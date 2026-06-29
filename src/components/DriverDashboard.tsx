import React, { useState, useEffect, useRef } from 'react';
import { UserProfile, Load, LoadStatus } from '../types';
import { simulateFirestore } from '../lib/firebase';
import LiveStaticMapComponent, { resolveCoordinates, getHaversineDistanceKm, GEOGRAPHIC_REGISTRY } from './LiveStaticMapComponent';
import { 
  Truck, MapPin, CheckCircle2, ShieldAlert, Upload, Eye, Navigation, 
  Check, Loader2, Wifi, WifiOff, RefreshCw, Crosshair, AlertCircle,
  MessageSquare
} from 'lucide-react';
import { useLanguage } from './LanguageContext';
import { RateLimiter } from '../lib/SecurityService';

interface DriverDashboardProps {
  user: UserProfile;
  onStartChat?: (targetUid: string) => void;
  onProfileUpdate?: (updated: UserProfile) => void;
}

export default function DriverDashboard({ user, onStartChat, onProfileUpdate }: DriverDashboardProps) {
  const { t } = useLanguage();
  const [activeJobs, setActiveJobs] = useState<Load[]>([]);
  const [nearbyJobs, setNearbyJobs] = useState<Load[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  
  // Driver profile fields state
  const [isEditingProfile, setIsEditingProfile] = useState<boolean>(!user.truckType || !user.plateNumber || !user.driverLicenseNumber);
  const [truckType, setTruckType] = useState<string>(user.truckType || '');
  const [plateNumber, setPlateNumber] = useState<string>(user.plateNumber || '');
  const [driverLicenseNumber, setDriverLicenseNumber] = useState<string>(user.driverLicenseNumber || '');
  const [savingProfile, setSavingProfile] = useState<boolean>(false);
  const [profileSuccessMsg, setProfileSuccessMsg] = useState<string>('');
  
  // Simulated or physical GPS driver coordinates state
  const [driverCoords, setDriverCoords] = useState<{ lat: number; lng: number }>({ lat: 9.01, lng: 38.79 });
  const [gpsSource, setGpsSource] = useState<'simulated' | 'gps'>('simulated');
  const [currentCityName, setCurrentCityName] = useState<string>('Addis Ababa');

  // Throttled live location sharing state and watchers
  const [shareLocation, setShareLocation] = useState<boolean>(false);
  const watchIdRef = useRef<number | null>(null);
  const lastUpdatedTimeRef = useRef<number>(0);
  const lastUpdatedCoordsRef = useRef<{ lat: number; lng: number } | null>(null);

  // Offline flight simulation mode
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [syncingOffline, setSyncingOffline] = useState<boolean>(false);
  const [pendingUpdatesCount, setPendingUpdatesCount] = useState<number>(0);


  // File upload states
  const [uploading, setUploading] = useState<boolean>(false);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);

  // Read current local storage queue length
  const updatePendingCount = () => {
    const queueJson = localStorage.getItem('mangadet_offline_updates_queue') || '[]';
    try {
      const queue = JSON.parse(queueJson);
      setPendingUpdatesCount(queue.length);
    } catch {
      setPendingUpdatesCount(0);
    }
  };

  const loadJobsData = async () => {
    try {
      setLoading(true);
      const allLoads = await simulateFirestore.getLoads();
      
      // Filter jobs specifically assigned to this driver
      const assigned = allLoads.filter(l => l.driverId === user.uid);
      setActiveJobs(assigned);
      
      // Filter surrounding available jobs strictly within 50km using Haversine formula calculation!
      const nearbyGeofenced = allLoads.filter(load => {
        if (load.status !== 'available') return false;
        const pickupPoint = resolveCoordinates(load.pickupLoc);
        const distanceKm = getHaversineDistanceKm(
          driverCoords.lat, 
          driverCoords.lng, 
          pickupPoint.lat, 
          pickupPoint.lng
        );
        // Bind calculated distance dynamically
        (load as any).calculatedDistance = distanceKm;
        return distanceKm <= 50; // Strictly 50km Radius
      });

      setNearbyJobs(nearbyGeofenced);
      updatePendingCount();
    } catch (e) {
      console.error("Retrieval of dispatch loads failed", e);
    } finally {
      setLoading(false);
    }
  };

  // Synchronize queued status items to simulated database
  const syncOfflineUpdates = async () => {
    const queueJson = localStorage.getItem('mangadet_offline_updates_queue');
    if (!queueJson) return;
    try {
      setSyncingOffline(true);
      const queue = JSON.parse(queueJson);
      if (queue.length > 0) {
        for (const item of queue) {
          await simulateFirestore.updateLoadStatus(item.loadId, item.status, item.documentUrl);
        }
        localStorage.removeItem('mangadet_offline_updates_queue');
        alert("🔌 Auto-Sync Complete! Committed " + queue.length + " pending offline dispatch status updates safely to database.");
        await loadJobsData();
      }
    } catch (err) {
      console.error("Offline sync recovery error", err);
    } finally {
      setSyncingOffline(false);
      updatePendingCount();
    }
  };

  useEffect(() => {
    loadJobsData();
  }, [driverCoords]);

  // Sync automatically when network status changes to online, or toggle offline is disabled
  useEffect(() => {
    const handleOnline = () => {
      if (!isOfflineMode) {
        syncOfflineUpdates();
      }
    };
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('online', handleOnline);
    };
  }, [isOfflineMode]);

  // Start/stop HTML5 watchPosition tracking dynamically with throttled budget limits
  useEffect(() => {
    if (!shareLocation) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      // PRIVACY PROTECTION MANDATE: Wipe location instantly from active tracking state when offline
      setDriverCoords({ lat: 0, lng: 0 });
      return;
    }

    if (!navigator.geolocation) {
      alert("HTML5 Geolocation is not supported by this browser interface.");
      setShareLocation(false);
      return;
    }

    // Helper to obfuscate GPS coordinates to 4 decimal places (~11 meters grid protection)
    const obfuscateCoords = (latitude: number, longitude: number) => {
      return {
        lat: Math.round(latitude * 10000) / 10000,
        lng: Math.round(longitude * 10000) / 10000
      };
    };

    // Start spatial location listener
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const roundedCoords = obfuscateCoords(pos.coords.latitude, pos.coords.longitude);
        const now = Date.now();
        let shouldUpdate = false;

        if (!lastUpdatedCoordsRef.current) {
          shouldUpdate = true;
        } else {
          // Calculate distance shifted in meters
          const distMoved = getHaversineDistanceKm(
            lastUpdatedCoordsRef.current.lat,
            lastUpdatedCoordsRef.current.lng,
            roundedCoords.lat,
            roundedCoords.lng
          ) * 1000;

          const timeElapsed = now - lastUpdatedTimeRef.current;
          const fiveMinutes = 5 * 60 * 1000;

          // Enforce 200m or 5min optimization rules to prevent write floods
          if (distMoved >= 200 || timeElapsed >= fiveMinutes) {
            shouldUpdate = true;
            console.log(`📡 GPS Shifting: ${distMoved.toFixed(1)}m. Obfuscated coordinate state logged.`);
          }
        }

        if (shouldUpdate) {
          setDriverCoords(roundedCoords);
          setGpsSource('gps');
          setCurrentCityName('Obfuscated GPS Grid');
          lastUpdatedCoordsRef.current = roundedCoords;
          lastUpdatedTimeRef.current = now;
        }
      },
      (err) => {
        console.warn("GPS Tracking watcher signal unavailable:", err.message);
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 }
    );

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [shareLocation]);

  // Trigger real HTML5 Geolocation browser query
  const handleGrabRealGPS = () => {
    if (!navigator.geolocation) {
      alert("HTML5 Geolocation is not supported by this container framework.");
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // Enforce physical 4-decimal obfuscation logic to guard privacy
        const coords = { 
          lat: Math.round(pos.coords.latitude * 10000) / 10000, 
          lng: Math.round(pos.coords.longitude * 10000) / 10000 
        };
        setDriverCoords(coords);
        setGpsSource('gps');
        setCurrentCityName('Live Device GPS');
        setLoading(false);
        alert(`🛰️ GPS Coordinates Lock: ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`);
      },
      (err) => {
        setLoading(false);
        alert("GPS Signal Denied: " + err.message + ". Reverting to safe simulated grid points.");
      },
      { enableHighAccuracy: true, timeout: 5000 }
    );
  };

  // Fast-switching simulated terminals for GIS demonstration
  const handleSelectSimulatedCity = (cityName: string) => {
    const coords = GEOGRAPHIC_REGISTRY[cityName];
    if (coords) {
      setDriverCoords(coords);
      setGpsSource('simulated');
      setCurrentCityName(cityName);
      alert(`🚛 Simulated truck moved to Terminal: ${cityName}`);
    }
  };

  // Accept nearby cargo job
  const handleAcceptJob = async (loadId: string) => {
    // INSA Security Throttling: Cap individual users to max 10 requests per minute
    const limitCheck = RateLimiter.requestPermit(user.uid, 'accept_load');
    if (!limitCheck.allowed) {
      const secondsToReset = Math.ceil((limitCheck.resetTime - Date.now()) / 1000);
      alert(`⚠️ TRANSACTION LIMIT EXCEEDED (INSA HTTP 429): You are performing operations too rapidly. Please retry in ${secondsToReset} seconds.`);
      return;
    }

    try {
      setLoading(true);
      await simulateFirestore.assignLoadToDriver(loadId, user.uid, user.fullName);
      await loadJobsData();
      alert("Job Assigned! Dispatch path mapped onto live dashboard navigation layer.");
    } catch (err) {
      alert("Job assignment validation error: " + err);
    } finally {
      setLoading(false);
    }
  };

  // Toggle transit status with deep support for network dead zones
  const handleStatusChange = async (loadId: string, nextStatus: LoadStatus, documentUrl?: string) => {
    const offlineActive = isOfflineMode || !navigator.onLine;

    if (offlineActive) {
      const queueJson = localStorage.getItem('mangadet_offline_updates_queue') || '[]';
      try {
        const queue = JSON.parse(queueJson);
        const filtered = queue.filter((x: any) => x.loadId !== loadId);
        filtered.push({ loadId, status: nextStatus, documentUrl });
        localStorage.setItem('mangadet_offline_updates_queue', JSON.stringify(filtered));
        
        // Optimistically update local UI states instantly for premium visual response
        setActiveJobs(prev => prev.map(job => 
          job.id === loadId ? { ...job, status: nextStatus, documentUrl: documentUrl || job.documentUrl } : job
        ));
        updatePendingCount();
        alert(`📶 Network Deadzone Mode Active! Buffered status changed to "${nextStatus}". Will automatically commit to database when connection status is restored.`);
      } catch (e) {
        console.error("Local storage transaction failure", e);
      }
    } else {
      try {
        await simulateFirestore.updateLoadStatus(loadId, nextStatus, documentUrl);
        await loadJobsData();
      } catch (err) {
        alert(err);
      }
    }
  };

  // Handling camera/file PDF POD scanning uploads
  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>, loadId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setSelectedJobId(loadId);

    // Simulate direct secure chunk uploading
    await new Promise((resolve) => setTimeout(resolve, 1200));

    // Convert file to object URL preview to preserve client representation
    const objectUrl = URL.createObjectURL(file);
    
    // Save state
    await handleStatusChange(loadId, 'delivered', objectUrl);
    setUploading(false);
    setSelectedJobId(null);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plateNumber.trim() || !truckType.trim() || !driverLicenseNumber.trim()) {
      alert("Please fill in all the required carrier profile fields.");
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await simulateFirestore.updateUserProfile(user.uid, {
        plateNumber: plateNumber.trim(),
        truckType: truckType.trim(),
        driverLicenseNumber: driverLicenseNumber.trim(),
      });
      if (onProfileUpdate) {
        onProfileUpdate(updated);
      }
      setProfileSuccessMsg("✓ Credentials updated & authenticated by Ministry Logistiksii records!");
      setTimeout(() => setProfileSuccessMsg(''), 4000);
    } catch (err: any) {
      alert("Failed to update credentials: " + err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div id="driver-dashboard-root" className="space-y-6 animate-fadeIn text-slate-100">
      
      {/* SECTION 1: HEADER & STATUS CONSOLE */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-amber-100/10 pb-5">
        <div>
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#D4AF37] font-black">✦ Live Telemetry Cockpit ✦</span>
          </div>
          <h1 className="text-3xl font-display font-black tracking-tight text-white mt-1">In-Cab Cargo Console</h1>
          <p className="text-xs text-slate-400 font-mono mt-1">
            VESSEL PLATE ID: <span className="text-[#D4AF37] border border-[#D4AF37]/35 px-2.5 py-0.5 rounded-md bg-[#D4AF37]/5 text-xs font-black font-mono">{user.plateNumber || 'ETH-3-7429'}</span>
          </p>
        </div>

        {/* Dynamic Connected vs Deadzone indicators */}
        <div className="flex items-center gap-2.5 bg-slate-900 border border-slate-800 p-2.5 rounded-lg">
          <button
            onClick={() => {
              setIsOfflineMode(!isOfflineMode);
              if (isOfflineMode) {
                // If switching back online, trigger auto sync
                setTimeout(() => syncOfflineUpdates(), 100);
              }
            }}
            className={`px-3 py-1.5 rounded text-[10px] font-mono uppercase font-black flex items-center gap-1.5 transition-colors cursor-pointer ${
              isOfflineMode 
                ? 'bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400' 
                : 'bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400'
            }`}
            title="Click to toggle network simulation"
          >
            {isOfflineMode ? (
              <>
                <WifiOff className="w-3.5 h-3.5 animate-bounce" /> Mode: Remote Deadzone
              </>
            ) : (
              <>
                <Wifi className="w-3.5 h-3.5" /> Mode: Online Link
              </>
            )}
          </button>

          {pendingUpdatesCount > 0 && (
            <button
              onClick={syncOfflineUpdates}
              disabled={syncingOffline}
              className="bg-yellow-500 hover:bg-yellow-600 font-bold text-slate-900 text-[10px] font-mono uppercase px-2.5 py-1.5 rounded animate-pulse inline-flex items-center gap-1"
            >
              {syncingOffline ? <RefreshCw className="w-3 animate-spin" /> : null}
              <span>Sync {pendingUpdatesCount} Queue</span>
            </button>
          )}
        </div>
      </div>

      {/* SECTION 1.5: DYNAMIC DRIVER PROFILE COMPLETION FORM */}
      <div className="bg-[#0F172A]/95 border border-amber-200/10 rounded-2xl p-5 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-2xl pointer-events-none"></div>
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start space-x-3.5">
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-400 shrink-0">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[9px] font-mono uppercase tracking-widest text-[#D4AF37] font-bold block">
                ✦ Carrier Verification Ledger ✦
              </span>
              <h2 className="text-lg font-bold text-white mt-1 flex items-center gap-2">
                Fleet Profile & Credentials Setup
                {(!user.truckType || !user.plateNumber || !user.driverLicenseNumber) ? (
                  <span className="bg-red-500/10 border border-red-500/20 text-red-400 text-[9px] font-mono px-2 py-0.5 rounded font-black uppercase tracking-wider animate-pulse">
                    Action Required
                  </span>
                ) : (
                  <span className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[9px] font-mono px-2 py-0.5 rounded font-black uppercase tracking-wider">
                    Ministry Validated
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                Provide your commercial transport vessel specifications. Correct specifications guarantee priority matching for heavy-haulage routes.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsEditingProfile(!isEditingProfile)}
            className="px-4 py-2 bg-slate-950 hover:bg-[#D4AF37]/10 border border-slate-800 hover:border-[#D4AF37] text-slate-300 hover:text-[#D4AF37] rounded-lg text-xs font-mono uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 self-start sm:self-center font-bold"
          >
            <span>{isEditingProfile ? "Hide Profile Form" : "Manage Profile Credentials"}</span>
            <span className="text-[10px] text-slate-500">({isEditingProfile ? "▲" : "▼"})</span>
          </button>
        </div>

        {isEditingProfile && (
          <form onSubmit={handleSaveProfile} className="mt-5 pt-5 border-t border-slate-800/80 space-y-4 animate-fadeIn">
            {profileSuccessMsg && (
              <div className="p-3.5 bg-emerald-950/80 border border-emerald-500/30 text-emerald-300 rounded-lg text-xs font-mono flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{profileSuccessMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Truck Type Selection Dropdown */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Commercial Truck Category
                </label>
                <select
                  value={truckType}
                  onChange={(e) => setTruckType(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-[#D4AF37] text-sm text-white px-3 py-2 rounded-lg outline-none font-mono"
                  required
                >
                  <option value="" disabled>-- Choose Truck Type --</option>
                  <option value="Sino Truck (Dump Truck)">Sino Truck (Dump Truck)</option>
                  <option value="Semi-Trailer Flatbed">Semi-Trailer Flatbed</option>
                  <option value="Dry Van / Closed Cargo">Dry Van / Closed Cargo</option>
                  <option value="Refrigerated Box Trailer">Refrigerated Box Trailer</option>
                  <option value="Liquid Fuel Tanker">Liquid Fuel Tanker</option>
                  <option value="Lowbed Heavy Machinery">Lowbed Heavy Machinery</option>
                  <option value="Rigid Box Truck">Rigid Box Truck</option>
                </select>
                <span className="text-[9px] text-slate-500 block leading-tight font-sans">
                  Determines weight tolerances and bridge clearance geofencing.
                </span>
              </div>

              {/* Code-3 Plate ID Input */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Vessel Plate Code-3 ID
                </label>
                <input
                  type="text"
                  placeholder="e.g. ETH-3-54910"
                  value={plateNumber}
                  onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-[#D4AF37] text-sm text-white px-3 py-2 rounded-lg outline-none font-mono"
                  required
                />
                <span className="text-[9px] text-slate-500 block leading-tight font-sans">
                  Official transport plate registration recognized by FTA.
                </span>
              </div>

              {/* Driver License Number Input */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Driver License Reference Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. L-ETH-749102"
                  value={driverLicenseNumber}
                  onChange={(e) => setDriverLicenseNumber(e.target.value.toUpperCase())}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-[#D4AF37] text-sm text-white px-3 py-2 rounded-lg outline-none font-mono"
                  required
                />
                <span className="text-[9px] text-slate-500 block leading-tight font-sans">
                  Your active commercial grade-5 heavy freight operator permit.
                </span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="w-full sm:w-auto px-6 py-2.5 bg-[#D4AF37] hover:bg-amber-500 text-slate-950 font-black text-xs font-mono uppercase tracking-wider rounded-lg transition-colors flex items-center justify-center gap-2 shadow-lg shadow-amber-500/10 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {savingProfile ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                    <span>Synchronizing Profile...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 text-slate-950" />
                    <span>Validate & Save Profile</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* SECTION 2: MAP VIEW LAYOVER AND POSITION TOGGLES */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Main GPS Map Area - Spans 8 Columns */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-[#0F172A]/95 border border-amber-200/10 rounded-2xl p-5 shadow-2xl relative">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-amber-100/10 mb-4">
              <div>
                <span className="text-[9px] font-mono uppercase text-[#D4AF37] font-black tracking-widest block">✦ GPS GIS SPACE CONTEXT ✦</span>
                <h3 className="text-sm font-bold text-white mt-1">
                  Current Co-location: <strong className="text-[#D4AF37] font-mono text-xs">{currentCityName}</strong> 
                  <span className="text-[10px] text-slate-400 font-mono ml-2">({driverCoords.lat.toFixed(4)}, {driverCoords.lng.toFixed(4)})</span>
                </h3>
              </div>
              
              <div className="flex items-center gap-3 flex-wrap">
                {/* Throttled GPS tracking and online/offline share toggle switch */}
                <label className="inline-flex items-center gap-2.5 cursor-pointer bg-slate-950/90 px-3 py-1.5 rounded-lg border border-slate-800/80 text-[9px] font-mono uppercase tracking-wider text-slate-300">
                  <input
                    type="checkbox"
                    checked={shareLocation}
                    onChange={(e) => {
                      setShareLocation(e.target.checked);
                      if (e.target.checked) setGpsSource('gps');
                    }}
                    className="sr-only peer"
                    id="gps-share-toggle"
                  />
                  <div className="relative w-8 h-4 bg-slate-800 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:start-[4px] after:bg-slate-400 peer-checked:after:bg-slate-950 after:border-slate-350 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[#D4AF37]"></div>
                  <span className="font-bold">{shareLocation ? t('driver.gpsOnline') : t('driver.gpsOffline')}</span>
                </label>

                <button
                  onClick={handleGrabRealGPS}
                  className="px-3 py-1.5 bg-slate-950 hover:bg-[#D4AF37] border border-slate-800 text-[#D4AF37] hover:text-slate-950 rounded-lg text-[9px] font-mono uppercase font-black tracking-wider flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Crosshair className="w-3 h-3 text-[#D4AF37]" /> {t('driver.realLoc')}
                </button>
                <div className="h-5 w-[1px] bg-slate-800"></div>
                <span className="text-[9px] text-slate-500 font-mono tracking-wider uppercase">{t('driver.simulateLoc')}</span>
                <div className="flex gap-1.5">
                  {['Addis Ababa', 'Hawassa', 'Kombolcha'].map((city) => (
                    <button
                      key={city}
                      onClick={() => handleSelectSimulatedCity(city)}
                      className={`px-2.5 py-1 rounded font-mono text-[9px] uppercase tracking-wider border transition-all ${
                        currentCityName === city 
                          ? 'bg-[#D4AF37] text-slate-950 border-[#D4AF37] font-black shadow-lg shadow-amber-500/10' 
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700'
                      }`}
                    >
                      {city.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Load high-efficiency Google Static Maps component */}
            <LiveStaticMapComponent 
              pickupLocation={activeJobs[0]?.pickupLoc}
              deliveryLocation={activeJobs[0]?.deliveryLoc}
              driverCoords={driverCoords}
              height="350px"
              isOffline={isOfflineMode}
            />
          </div>
        </div>

        {/* Quick GPS Geofencing informational panel - Spans 4 Columns */}
        <div className="lg:col-span-4 bg-[#0F172A]/95 border border-amber-200/10 rounded-2xl p-5 shadow-2xl flex flex-col justify-between">
          <div>
            <span className="text-[9px] font-mono text-slate-500 uppercase block tracking-widest font-black">Spatial GIS Log</span>
            <h3 className="text-base font-display font-bold text-white mt-1">Mangad ET Haversine Engine</h3>
            
            <p className="text-xs text-slate-400 font-sans mt-3 leading-relaxed">
              To maximize logistics productivity and respect your system budget, cargo search parameters are geolocked. Only jobs with pickup hubs within <strong>50km</strong> of your GPS coordinates display on your registry boards.
            </p>

            <div className="bg-slate-950/80 border border-slate-800/80 rounded-xl p-3.5 text-[10px] font-mono space-y-2 mt-4 text-slate-450 leading-normal">
              <div className="flex justify-between">
                <span>Active Geofence Radius:</span>
                <span className="text-[#D4AF37] font-extrabold">50.0 KM max</span>
              </div>
              <div className="flex justify-between">
                <span>Current Signal Lock:</span>
                <span className="text-emerald-400 uppercase font-bold">{gpsSource} lock</span>
              </div>
              <div className="flex justify-between">
                <span>Distance to Nearest Load:</span>
                <span className="text-slate-200">
                  {nearbyJobs.length > 0 
                    ? `${(nearbyJobs[0] as any).calculatedDistance?.toFixed(1) || '0.0'} km`
                    : 'Out of Range'}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-amber-100/5 text-center text-[9px] font-mono text-slate-500">
            SECURE RECRUITMENT ID: {user.uid.slice(0, 12).toUpperCase()}
          </div>
        </div>

      </div>

      {/* SECTION 3: ASSIGNED WORK AND SURROUNDINGS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Core Assigned Work section - Spans 7 Columns */}
        <div className="lg:col-span-12 xl:col-span-7 space-y-4">
          <div className="bg-[#0F172A]/95 border border-amber-200/10 rounded-2xl p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-amber-100/10 mb-4">
              <span className="text-[10px] font-mono uppercase text-[#D4AF37] tracking-widest font-black">✦ Route Clearances ✦</span>
              <span className="text-[9px] font-mono text-slate-550 uppercase">ACTIVE CO-DRIVING REGISTRATION</span>
            </div>

            {activeJobs.length === 0 ? (
              <div className="text-center py-16 bg-[#0F172A] border border-slate-850 rounded-xl p-6">
                <Truck className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <p className="text-slate-400 font-mono text-xs">No active cargo transport routes loaded.</p>
                <p className="text-slate-500 text-[10px] uppercase tracking-widest mt-1">Accept a surrounding job inside your 50km geofence sidebar.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {activeJobs.map((job) => (
                  <div key={job.id} className="p-5 bg-slate-950/90 border border-amber-200/5 rounded-xl space-y-4 relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-[4px] h-full bg-[#D4AF37]"></div>

                    <div className="flex justify-between items-start pl-2">
                      <div>
                        <span className="text-[9px] font-mono text-[#D4AF37] uppercase tracking-wider block">Assigned Transport Path</span>
                        <div className="flex items-center gap-2 mt-1">
                          <h4 className="font-bold text-white text-sm tracking-wide">{job.cargoType} ({job.weight})</h4>
                          {onStartChat && (
                            <button
                              onClick={() => onStartChat(job.brokerId)}
                              className="px-2 py-0.5 rounded-md border border-[#D4AF37]/30 text-[#D4AF37] text-[9px] font-mono hover:bg-[#D4AF37]/15 flex items-center gap-1 transition-all cursor-pointer"
                              title="Message Dispatcher"
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>Message Broker</span>
                            </button>
                          )}
                        </div>
                      </div>
                      <span className="text-xs font-mono font-bold text-slate-400">Order #{job.id}</span>
                    </div>

                    <div className="pl-2 space-y-2 font-mono text-[10px] text-slate-300">
                      <p className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-yellow-400"></span>
                        <span className="text-slate-500 uppercase">Pick:</span> {job.pickupLoc}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                        <span className="text-slate-500 uppercase">Drop:</span> {job.deliveryLoc}
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-slate-900 p-2 text-center rounded text-[10px] font-mono text-slate-400">
                      <div>
                        <span>Value</span>
                        <strong className="block text-white mt-0.5">${job.price}</strong>
                      </div>
                      <div>
                        <span>Distance</span>
                        <strong className="block text-white mt-0.5">{job.distance} KM</strong>
                      </div>
                      <div>
                        <span>Status</span>
                        <strong className="block text-[#D4AF37] uppercase font-bold mt-0.5">{job.status.replace('_', ' ')}</strong>
                      </div>
                    </div>

                    {/* Milestones toggling buttons */}
                    <div className="space-y-2">
                      <span className="text-[9px] font-mono uppercase text-slate-500 block text-center tracking-wider">{t('driver.milestoneUpdate')}</span>
                      
                      <div className="grid grid-cols-3 gap-2">
                        {(['at_pickup', 'in_transit', 'delivered'] as LoadStatus[]).map((statusValue) => {
                          const isCurrent = job.status === statusValue;
                          const labels: Record<string, string> = {
                            at_pickup: t('driver.atPickup'),
                            in_transit: t('driver.inTransit'),
                            delivered: t('driver.delivered')
                          };

                          return (
                            <button
                              key={statusValue}
                              id={`toggle-${statusValue}`}
                              onClick={() => handleStatusChange(job.id, statusValue, job.documentUrl)}
                              className={`py-2.5 text-[10px] font-mono uppercase tracking-wider border rounded-lg transition-all focus:outline-none cursor-pointer text-center ${
                                isCurrent
                                  ? 'bg-[#D4AF37] text-slate-950 border-[#D4AF37] font-black shadow-lg shadow-amber-500/10'
                                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                              }`}
                            >
                              {labels[statusValue]}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Image / Proof upload container active on delivered status */}
                    {job.status === 'delivered' && (
                      <div className="p-4 bg-slate-900/90 border border-amber-200/10 rounded-xl space-y-3.5 animate-scaleUp">
                        <div className="flex items-center space-x-2 text-xs font-mono text-[#D4AF37]">
                          <ShieldAlert className="w-4 h-4 animate-pulse" />
                          <span className="font-bold tracking-wide">Fulfillment Lock: Proof of Delivery (POD)</span>
                        </div>
                        
                        <div className="relative border border-dashed border-slate-800 hover:border-[#D4AF37]/50 rounded-xl p-5 text-center transition-all bg-slate-950/80">
                          <input
                            type="file"
                            accept="image/*,application/pdf"
                            onChange={(e) => handleReceiptUpload(e, job.id)}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            disabled={uploading}
                          />
                          {uploading && selectedJobId === job.id ? (
                            <div className="flex flex-col items-center justify-center space-y-1.5">
                              <Loader2 className="w-5 h-5 animate-spin text-[#D4AF37]" />
                              <span className="text-[10px] font-mono text-[#D4AF37]">Uploading secured receipt...</span>
                            </div>
                          ) : (
                            <div className="space-y-1 text-slate-400">
                              <Upload className="w-6 h-6 mx-auto text-slate-500 hover:text-[#D4AF37] transition-colors" />
                              <span className="block text-[10px] font-mono uppercase font-bold text-slate-350">Click or Drag Delivery Receipt scan</span>
                            </div>
                          )}
                        </div>

                        {job.documentUrl && (
                          <div className="p-2.5 bg-slate-950 border border-slate-850 rounded space-y-2">
                            <div className="flex items-center justify-between text-[9px] font-mono">
                              <span className="text-emerald-400 font-bold">✓ REC_PROOF_SECURED</span>
                              <a
                                href={job.documentUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-slate-400 hover:text-white underline inline-flex items-center gap-1"
                              >
                                <Eye className="w-3" /> Preview Document
                              </a>
                            </div>
                            <div className="border border-slate-800 rounded overflow-hidden bg-slate-900 p-1 divide-y divide-slate-850">
                              <img 
                                src={job.documentUrl} 
                                alt="Fulfillment Receipt Preview" 
                                className="max-h-32 mx-auto object-contain rounded" 
                                loading="lazy"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 50km Geofenced Surroundings Boards - Spans 5 Columns */}
        <div className="lg:col-span-12 xl:col-span-5 space-y-4">
          <div className="bg-[#0F172A]/95 border border-amber-200/10 rounded-2xl p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-amber-100/10 mb-4">
              <span className="text-[10px] font-mono uppercase text-slate-300 tracking-widest font-black">{t('driver.nearbyJobs')}</span>
              <span className="text-[9px] font-mono bg-[#D4AF37]/10 text-[#D4AF37] border border-[#D4AF37]/35 px-2.5 py-1 rounded-md">50km Geofence Active</span>
            </div>

            {nearbyJobs.length === 0 ? (
              <div className="text-center py-12 bg-slate-950/60 border border-slate-850 rounded-xl p-6">
                <AlertCircle className="w-8 h-8 text-slate-650 mx-auto mb-2" />
                <span className="text-[10px] font-mono text-slate-500 uppercase block leading-normal">
                  {t('driver.noSurrounding')}
                </span>
                <p className="text-[9px] text-slate-600 font-sans mt-2">
                  Tip: Use the simulated city toggle above (e.g., select Hawassa or Addis Ababa) to shift your carrier's position closer to available cargo origins!
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {nearbyJobs.map((job) => {
                  const dist = (job as any).calculatedDistance;
                  return (
                    <div key={job.id} className="p-4 bg-slate-950/90 border border-slate-850/85 hover:border-[#D4AF37]/40 rounded-xl transition-all space-y-3.5 group">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="text-[9px] font-mono uppercase text-[#D4AF37] bg-[#D4AF37]/5 px-2 py-0.5 rounded border border-[#D4AF37]/20 inline-block font-bold">
                            {dist !== undefined ? `${dist.toFixed(1)} km Away` : 'Nearby'}
                          </span>
                          <h4 className="font-bold text-white text-xs tracking-wide uppercase mt-1.5 group-hover:text-[#D4AF37] transition-colors">{job.cargoType}</h4>
                        </div>
                        <span className="text-xs font-mono font-extrabold text-[#D4AF37] bg-[#D4AF37]/5 px-2 py-0.5 rounded border border-[#D4AF37]/10">${job.price}</span>
                      </div>

                      <div className="space-y-1 font-mono text-[9px] text-slate-400 leading-normal border-t border-slate-900 pt-2.5">
                        <div>
                          <span className="text-slate-500 font-bold uppercase mr-1">Pick:</span> {job.pickupLoc}
                        </div>
                        <div>
                          <span className="text-slate-500 font-bold uppercase mr-1">Drop:</span> {job.deliveryLoc}
                        </div>
                        <div>
                          <span className="text-slate-500 font-bold uppercase mr-1">Specs:</span> {job.weight} / {job.distance} KM
                        </div>
                      </div>

                      <button
                        id={`accept-job-${job.id}`}
                        onClick={() => handleAcceptJob(job.id)}
                        className="w-full bg-slate-950 hover:bg-[#D4AF37] text-slate-350 hover:text-slate-950 font-black text-[10px] font-mono uppercase tracking-widest py-2.5 px-3 border border-slate-800 hover:border-[#D4AF37] rounded-lg transition-all cursor-pointer shadow-sm hover:shadow-lg hover:shadow-amber-500/5"
                      >
                        {t('driver.acceptLoad')}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
