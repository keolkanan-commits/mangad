import React, { useState, useEffect, useRef } from 'react';
import { useLeafletLoader } from './useLeafletLoader';
import { calculateDistance, estimateETA, Coordinates } from './haversineUtils';
import { MapPin, Navigation, Phone, Clock, AlertTriangle, ShieldCheck, RefreshCw, Activity } from 'lucide-react';

export interface DriverTelemetry {
  id: string;
  name: string;
  phone: string;
  plate: string;
  lat: number;
  lng: number;
  speed: number;
  bearing: number;
  lastSeen: number;
}

const ET_TOWNS = [
  { name: 'Addis Ababa (Bole Hub)', coords: { lat: 9.02, lng: 38.74 } },
  { name: 'Adama Cargo Yard', coords: { lat: 8.54, lng: 39.27 } },
  { name: 'Hawassa Industrial Zone', coords: { lat: 7.05, lng: 38.49 } },
  { name: 'Kombolcha Shipping Terminal', coords: { lat: 11.08, lng: 39.74 } }
];

// Offline fallback static cache buffer structure
const LOCAL_STORAGE_KEY = 'mangadet_client_offline_drivers_cache';

export default function ClientMapComponent() {
  const { isReady, error } = useLeafletLoader();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<{ [key: string]: any }>({});
  const polylineRef = useRef<any>(null);

  // States
  const [selectedTownIdx, setSelectedTownIdx] = useState<number>(0);
  const [driverTelemetry, setDriverTelemetry] = useState<DriverTelemetry[]>([]);
  const [selectedDriver, setSelectedDriver] = useState<DriverTelemetry | null>(null);
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [isSimulatingMovement, setIsSimulatingMovement] = useState<boolean>(true);

  // Load baseline drivers and support offline cache
  useEffect(() => {
    // Attempt standard loading from network fallback to device Storage
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    
    const freshData: DriverTelemetry[] = [
      {
        id: 'TX-901',
        name: 'Girma Wolde',
        phone: '+251 911 22 3344',
        plate: 'AA-3-B1001',
        lat: 9.035,
        lng: 38.775,
        speed: 42,
        bearing: 90,
        lastSeen: Date.now()
      },
      {
        id: 'TX-902',
        name: 'Abeba Kebede',
        phone: '+251 909 33 4455',
        plate: 'OR-3-A5002',
        lat: 8.56,
        lng: 39.31,
        speed: 55,
        bearing: 180,
        lastSeen: Date.now() - 5000
      },
      {
        id: 'TX-903',
        name: 'Zerihun Kassahun',
        phone: '+251 912 55 6677',
        plate: 'ET-3-C9003',
        lat: 7.07,
        lng: 38.51,
        speed: 48,
        bearing: 270,
        lastSeen: Date.now() - 10000
      }
    ];

    if (!isOnline) {
      setIsOfflineMode(true);
      const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (cached) {
        setDriverTelemetry(JSON.parse(cached));
      } else {
        setDriverTelemetry(freshData);
      }
    } else {
      setDriverTelemetry(freshData);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(freshData));
    }
  }, []);

  // Simulates incremental real-time driving updates (smooth interpolation demonstration)
  useEffect(() => {
    if (!isSimulatingMovement || driverTelemetry.length === 0) return;

    const timer = setInterval(() => {
      setDriverTelemetry(prevList => {
        const nextList = prevList.map(driver => {
          // Slowly increment lat/lng towards the current chosen centertown
          const targetCoords = ET_TOWNS[selectedTownIdx].coords;
          
          const deltaLat = (targetCoords.lat - driver.lat) * 0.05;
          const deltaLng = (targetCoords.lng - driver.lng) * 0.05;
          
          // Add minor jitter variance to display realistic roads coordinates
          const jitterLat = (Math.random() - 0.5) * 0.002;
          const jitterLng = (Math.random() - 0.5) * 0.002;

          return {
            ...driver,
            lat: driver.lat + deltaLat + jitterLat,
            lng: driver.lng + deltaLng + jitterLng,
            speed: Math.floor(35 + Math.random() * 20),
            bearing: Math.floor(Math.random() * 360),
            lastSeen: Date.now()
          };
        });

        // Sync to cache
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(nextList));
        return nextList;
      });
    }, 4000); // Trigger client map interpolation ticks every 4 seconds

    return () => clearInterval(timer);
  }, [isSimulatingMovement, selectedTownIdx, driverTelemetry.length]);

  // Leaflet lifecycle
  useEffect(() => {
    if (!isReady || !mapContainerRef.current || driverTelemetry.length === 0) return;

    const L = (window as any).L;
    const targetTown = ET_TOWNS[selectedTownIdx];

    // Build map instance
    if (!mapRef.current) {
      mapRef.current = L.map(mapContainerRef.current, {
        center: [targetTown.coords.lat, targetTown.coords.lng],
        zoom: 12,
        zoomControl: true
      });

      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '© OpenStreetMap contributors © CartoDB'
      }).addTo(mapRef.current);
    } else {
      // Reposition / Pan to selected town center
      mapRef.current.setView([targetTown.coords.lat, targetTown.coords.lng], 11, { animate: true });
    }

    // Coordinate displays updates loop
    driverTelemetry.forEach(driver => {
      const { id, lat, lng, name, plate } = driver;
      
      // Compute actual Haversine distance
      const distance = calculateDistance(targetTown.coords, { lat, lng });
      const eta = estimateETA(distance);

      if (markersRef.current[id]) {
        // Smooth slide-animate marker position to current coordinates
        markersRef.current[id].setLatLng([lat, lng]);
        
        // Dynamic update binding popups
        markersRef.current[id].getPopup().setContent(`
          <div class="text-slate-950 font-sans p-1 text-xs">
            <p class="font-bold border-b border-slate-150 pb-1 text-[10px] text-indigo-600 font-mono">Dispatched Courier</p>
            <p class="font-bold text-sm mt-1">${name}</p>
            <p class="text-[10px] text-slate-550">${plate}</p>
            <p class="text-[10px] font-semibold mt-1.5 text-slate-700 font-mono">
              Distance: ${distance.toFixed(1)} km <br/>
              ETA: ${eta.formattedEta}
            </p>
          </div>
        `);
      } else {
        // Construct new Leaflet marker
        const markerColor = '#6366F1'; // Indigo client dispatcher marker theme
        
        const animatedIcon = L.divIcon({
          html: `
            <div class="relative flex items-center justify-center">
              <span class="animate-ping absolute inline-flex h-4 w-4 rounded-full bg-indigo-400 opacity-60"></span>
              <div class="relative h-3 w-3 rounded-full bg-indigo-500 border border-white shadow-md"></div>
            </div>
          `,
          className: 'client-leaflet-animated-marker',
          iconSize: [16, 16],
          iconAnchor: [8, 8]
        });

        const newMarker = L.marker([lat, lng], { icon: animatedIcon })
          .addTo(mapRef.current)
          .bindPopup(`
            <div class="text-slate-950 font-sans p-1 text-xs">
              <p class="font-bold border-b border-slate-150 pb-1 text-[10px] text-indigo-600 font-mono">Dispatched Courier</p>
              <p class="font-bold text-sm mt-1">${name}</p>
            </div>
          `);

        newMarker.on('click', () => {
          setSelectedDriver(driver);
        });

        markersRef.current[id] = newMarker;
      }
    });

    // Draw routing lines to selected driver if highlighted
    if (selectedDriver) {
      const matched = driverTelemetry.find(d => d.id === selectedDriver.id);
      if (matched) {
        if (polylineRef.current) {
          mapRef.current.removeLayer(polylineRef.current);
        }

        // Draw routing line from driver position to current town target pickup checkpoint
        polylineRef.current = L.polyline(
          [
            [matched.lat, matched.lng],
            [targetTown.coords.lat, targetTown.coords.lng]
          ],
          {
            color: '#6366F1',
            weight: 3.5,
            dashArray: '5, 8',
            opacity: 0.8
          }
        ).addTo(mapRef.current);
      }
    }

  }, [isReady, selectedTownIdx, driverTelemetry, selectedDriver]);

  // Clean obsolete lines
  useEffect(() => {
    return () => {
      if (polylineRef.current && mapRef.current) {
        mapRef.current.removeLayer(polylineRef.current);
      }
    };
  }, []);

  return (
    <div className="space-y-4">
      {/* Offline Status Warning Header Panel */}
      {isOfflineMode && (
        <div className="bg-amber-950/20 border border-amber-900 rounded-xl p-3 flex items-center gap-3 text-amber-500">
          <AlertTriangle className="w-5 h-5 shrink-0 animate-pulse" />
          <div className="text-xs font-sans">
            <span className="font-bold uppercase font-mono">Bandwidth outage detected:</span> Showing standard regional carrier positions retrieved from local device cache matching offline procedures.
          </div>
        </div>
      )}

      {/* Selector layout bar */}
      <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xl">
        <div className="space-y-1 text-left w-full md:w-auto">
          <label className="text-[10px] font-mono uppercase text-slate-400">Cargo Pickup Spot</label>
          <select
            value={selectedTownIdx}
            onChange={e => {
              setSelectedTownIdx(parseInt(e.target.value, 10));
              setSelectedDriver(null);
            }}
            className="w-full md:w-64 bg-slate-950 border border-slate-800 rounded px-3 py-2 text-xs text-white uppercase tracking-wider font-mono focus:outline-none focus:border-indigo-500 cursor-pointer"
          >
            {ET_TOWNS.map((town, idx) => (
              <option key={idx} value={idx}>
                {town.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3 self-end md:self-auto">
          <button
            onClick={() => setIsSimulatingMovement(prev => !prev)}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border font-mono text-[10px] uppercase font-bold tracking-wider transition-all cursor-pointer ${
              isSimulatingMovement
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-slate-950 border-slate-850 text-slate-400'
            }`}
          >
            <Activity className="w-4 h-4" />
            {isSimulatingMovement ? 'Live Pings Active' : 'Pause Simulation'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Map interface container */}
        <div className="lg:col-span-2 h-[400px] relative rounded-xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-950">
          {!isReady && (
            <div className="absolute inset-0 z-20 bg-slate-950 flex flex-col items-center justify-center text-center p-6 space-y-3">
              <div className="w-8 h-8 rounded-full border-t-2 border-indigo-500 animate-spin"></div>
              <p className="font-mono text-[10px] text-slate-400 uppercase tracking-widest">
                Deploying map layout controls...
              </p>
            </div>
          )}

          <div ref={mapContainerRef} className="w-full h-full z-10" />

          {/* Floating map coordinate locator indicator */}
          <div className="absolute top-3 left-3 bg-slate-900/95 border border-slate-800 rounded px-2.5 py-1 text-[9px] font-mono text-slate-400 pointer-events-none z-20">
            TARGET GPS: {ET_TOWNS[selectedTownIdx].coords.lat}, {ET_TOWNS[selectedTownIdx].coords.lng}
          </div>
        </div>

        {/* Selected Driver Inspection Details */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between shadow-2xl">
          {selectedDriver ? (
            <div className="space-y-4 text-left flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-slate-800 pb-3.5">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-lg">
                      <Navigation className="w-5 h-5 animate-pulse" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white tracking-tight">{selectedDriver.name}</h4>
                      <p className="text-[11px] text-slate-400 font-mono">{selectedDriver.plate}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 bg-emerald-500/15 border border-emerald-500/25 text-emerald-400 rounded">
                    ONLINE
                  </span>
                </div>

                {/* Tracking stats logs grid */}
                <div className="grid grid-cols-2 gap-3.5 mt-4">
                  <div className="bg-slate-950 border border-slate-850 p-3 rounded">
                    <span className="text-[9px] font-mono uppercase text-slate-500 block flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Driver ETA
                    </span>
                    <span className="text-xs font-bold text-indigo-400 block mt-1">
                      {estimateETA(calculateDistance(ET_TOWNS[selectedTownIdx].coords, selectedDriver)).formattedEta}
                    </span>
                  </div>

                  <div className="bg-slate-950 border border-slate-850 p-3 rounded">
                    <span className="text-[9px] font-mono uppercase text-slate-500 block">Current Speed</span>
                    <span className="text-xs font-bold text-white block mt-1">
                      {selectedDriver.speed} km/h
                    </span>
                  </div>
                </div>

                <div className="bg-slate-950/40 border border-slate-850 rounded p-3 text-[11px] leading-relaxed text-slate-400 space-y-1.5 mt-4 font-sans">
                  <div className="flex justify-between">
                    <span>Haversine Arc:</span>
                    <span className="text-white font-mono font-medium">
                      {calculateDistance(ET_TOWNS[selectedTownIdx].coords, selectedDriver).toFixed(1)} km
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Altitude Accuracy:</span>
                    <span className="text-indigo-400 font-mono font-medium">± 8 meters</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Security Telemetry:</span>
                    <span className="text-emerald-400 text-[10px] font-bold flex items-center gap-1 font-mono">
                      <ShieldCheck className="w-3 h-3" /> VERIFIED
                    </span>
                  </div>
                </div>
              </div>

              {/* Action trigger group */}
              <div className="pt-4 border-t border-slate-800 space-y-2">
                <a
                  href={`tel:${selectedDriver.phone}`}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs font-bold uppercase tracking-widest rounded-xl transition-all shadow-lg text-center cursor-pointer font-sans"
                >
                  <Phone className="w-3.5 h-3.5" /> Call Dispatch Node
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedDriver(null)}
                  className="w-full text-center py-2.5 font-mono text-[10px] text-slate-500 hover:text-slate-300 uppercase tracking-wider cursor-pointer font-bold"
                >
                  Deselect Driver
                </button>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500 space-y-3">
              <div className="w-12 h-12 rounded-full border border-slate-800 flex items-center justify-center text-slate-600">
                <MapPin className="w-6 h-6 animate-bounce" />
              </div>
              <div>
                <h5 className="text-xs font-bold text-slate-350 uppercase tracking-widest font-mono">No Node Inspected</h5>
                <p className="text-[10px] text-slate-500 font-sans leading-relaxed mt-1 max-w-[200px]">
                  Select an animated blue tracker marker pin on the map to evaluate coordinates, cargo capabilities, speed, and real-time checkpoint ETA logs.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
