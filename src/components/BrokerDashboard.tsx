import React, { useState, useEffect } from 'react';
import { UserProfile, Load } from '../types';
import { simulateFirestore } from '../lib/firebase';
import LiveStaticMapComponent, { resolveCoordinates, getHaversineDistanceKm } from './LiveStaticMapComponent';
import { 
  MapPin, Plus, UserCheck, ShieldCheck, DollarSign, Activity, 
  FileSpreadsheet, Loader2, Locate, Compass, AlertCircle, Info, CheckCircle,
  MessageSquare
} from 'lucide-react';

interface BrokerDashboardProps {
  user: UserProfile;
  onStartChat?: (targetUid: string) => void;
}

// Map each mock driver ID to a fixed simulated starting city coordinates
const getDriverCoords = (drv: UserProfile): { lat: number; lng: number } => {
  if (drv.uid === 'driver_demo_1') return { lat: 9.02, lng: 38.75 }; // Addis Ababa
  if (drv.uid === 'driver_pending_1') return { lat: 7.05, lng: 38.49 }; // Hawassa
  // Generate distinct coordinate offset based on UID length to showcase Haversine formula
  const saltLat = (drv.fullName.charCodeAt(0) % 10) * 0.08;
  const saltLng = (drv.fullName.charCodeAt(1) % 10) * 0.08;
  return { lat: 9.01 + saltLat, lng: 38.79 + saltLng };
};

export default function BrokerDashboard({ user, onStartChat }: BrokerDashboardProps) {
  const [loads, setLoads] = useState<Load[]>([]);
  const [drivers, setDrivers] = useState<UserProfile[]>([]);
  
  // High fidelity loader states
  const [loading, setLoading] = useState<boolean>(true);
  const [assigningLoadId, setAssigningLoadId] = useState<string | null>(null);
  const [selectedDriverId, setSelectedDriverId] = useState<string>('');
  
  // Track selected load on the Live Interactive Map layer
  const [selectedLoad, setSelectedLoad] = useState<Load | null>(null);

  // Freight Posting Form states
  const [showCreateForm, setShowCreateForm] = useState<boolean>(false);
  const [pickup, setPickup] = useState<string>('');
  const [delivery, setDelivery] = useState<string>('');
  const [price, setPrice] = useState<number>(3800);
  const [distance, setDistance] = useState<number>(275);
  const [cargoType, setCargoType] = useState<string>('');
  const [weight, setWeight] = useState<string>('8.5 Tons');
  
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<boolean>(false);

  // Prefill default coordinate forms for easier broker demo testing clickability
  const demoSectors = [
    { label: "Addis ➔ Hawassa", pick: "Bole Airport Cargo Terminal, Addis Ababa", drop: "Industrial Zone, Hawassa", dist: 275, prc: 4500, cgo: "Medical Refrigerated Supplies", wt: "3.5 Tons" },
    { label: "Djibouti ➔ Addis", pick: "Djibouti Port Dry Dock", drop: "Kaliti Custom Terminal, Addis Ababa", dist: 850, prc: 9800, cgo: "Raw Manufacturing Steel Rolls", wt: "18.0 Tons" },
    { label: "Mekelle ➔ Adama", pick: "Industrial Park, Kombolcha", drop: "Adama Logistics Park", dist: 155, prc: 2400, cgo: "Agricultural Export Packets", wt: "6.2 Tons" }
  ];

  const loadData = async () => {
    try {
      setLoading(true);
      const activeLoads = await simulateFirestore.getLoads();
      const driverPool = await simulateFirestore.getDrivers();
      
      setLoads(activeLoads);
      setDrivers(driverPool);
      
      // Auto-set the first load as active map focus if none is selected
      if (activeLoads.length > 0 && !selectedLoad) {
        setSelectedLoad(activeLoads[0]);
      }
    } catch (e) {
      console.error("Retrieval of broker loads error", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (drivers.length > 0 && !selectedDriverId) {
      setSelectedDriverId(drivers[0].uid);
    }
  }, [drivers, selectedDriverId]);

  // Insert Freight payload record
  const handleCreateLoad = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(false);

    if (!pickup || !delivery || !cargoType || !weight) {
      setFormError('Cargo physical specifications, pickup coordinate strings, and delivery points are required.');
      return;
    }

    try {
      const newL = await simulateFirestore.createLoad(
        pickup,
        delivery,
        Number(price),
        Number(distance),
        cargoType,
        weight,
        user.uid
      );
      setFormSuccess(true);
      setPickup('');
      setDelivery('');
      setPrice(3800);
      setDistance(275);
      setCargoType('');
      setWeight('8.5 Tons');
      setSelectedLoad(newL); // Focus newly created load on the interactive map
      setTimeout(() => setShowCreateForm(false), 1500);
      await loadData();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to capture cargo load outline.');
    }
  };

  // Perform active Dispatch Cargo Assignment
  const handleAssignDriver = async (loadId: string) => {
    if (!selectedDriverId) return;
    const matchedDriver = drivers.find(d => d.uid === selectedDriverId);
    if (!matchedDriver) return;

    try {
      await simulateFirestore.assignLoadToDriver(loadId, selectedDriverId, matchedDriver.fullName);
      setAssigningLoadId(null);
      await loadData();
      alert(`Carrier assigned! ${matchedDriver.fullName} dispatched. GPS and transit polylines are streaming live.`);
    } catch (e) {
      console.error("Manual carrier routing error: ", e);
    }
  };

  // Pre-fill fields with one-click demo loaders for effortless verification testing
  const populateExample = (sector: typeof demoSectors[0]) => {
    setPickup(sector.pick);
    setDelivery(sector.drop);
    setDistance(sector.dist);
    setPrice(sector.prc);
    setCargoType(sector.cgo);
    setWeight(sector.wt);
  };

  return (
    <div id="broker-dashboard-root" className="space-y-6 animate-fadeIn text-slate-100">
      
      {/* Upper Action Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-amber-100/10 pb-5">
        <div>
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-[#D4AF37] animate-pulse"></span>
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#D4AF37] font-black">✦ Broker Management Hub ✦</span>
          </div>
          <h1 className="text-3xl font-display font-black tracking-tight text-white mt-1">Freight Operations Console</h1>
          <p className="text-xs text-slate-400 font-mono mt-1">
            LOGGED IN SECTOR: <span className="text-white hover:text-[#D4AF37] transition-colors uppercase font-mono font-bold">{user.companyName || user.fullName}</span>
          </p>
        </div>

        <button
          id="toggle-create-load-btn"
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="bg-[#D4AF37] hover:bg-[#FFE34D] text-slate-950 font-black text-xs uppercase tracking-widest py-3.5 px-6 rounded-xl flex items-center justify-center space-x-2 transition-all transform active:scale-95 border border-[#D4AF37] self-start cursor-pointer shadow-lg shadow-[#D4AF37]/15 hover:shadow-[#D4AF37]/35"
        >
          <Plus className="w-4 h-4 text-slate-950 stroke-[3px]" />
          <span>Post Freight Order</span>
        </button>
      </div>

      {/* Dynamic Freight Creation Form */}
      {showCreateForm && (
        <form onSubmit={handleCreateLoad} className="bg-[#0F172A]/95 border border-amber-200/20 p-6 rounded-2xl space-y-5 animate-scaleUp shadow-2xl shadow-amber-500/[0.02]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-amber-100/10 pb-3.5 gap-2">
            <span className="text-sm font-bold font-mono text-[#D4AF37] uppercase tracking-wider">Configure New Logistics Freight Load</span>
            
            {/* Quick Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[9px] text-slate-450 font-mono uppercase mr-1">Helper Presets:</span>
              {demoSectors.map((sector, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => populateExample(sector)}
                  className="px-2.5 py-1 bg-slate-950 text-[#D4AF37] border border-[#D4AF37]/35 rounded text-[9px] font-mono hover:bg-[#D4AF37] hover:text-slate-950 transition-all font-bold cursor-pointer"
                >
                  {sector.label}
                </button>
              ))}
            </div>
          </div>

          {formError && (
            <div className="p-3 bg-red-900/10 border-l-2 border-red-500 text-xs text-red-200 font-mono rounded">
              {formError}
            </div>
          )}

          {formSuccess && (
            <div className="p-3 bg-emerald-950 border-l-2 border-emerald-500 text-xs text-emerald-200 font-mono rounded">
              ✓ Cargo load records listed successfully in fleet loggers! Focusing on map view.
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-450 mb-1.5 font-bold">Cargo Commodity Type</label>
              <input
                type="text"
                placeholder="e.g. Industrial Steel Tubes, Retail Coffee Bales"
                value={cargoType}
                onChange={(e) => setCargoType(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] text-sm text-white px-3.5 py-2.5 rounded-lg outline-none transition-all"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-455 mb-1.5 font-bold">Cargo Weight Estimation</label>
              <input
                type="text"
                placeholder="e.g. 12.5 Tons"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] text-sm text-white px-3.5 py-2.5 rounded-lg outline-none transition-all"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-450 mb-1.5 font-bold">Origin Pickup Terminal Name</label>
              <input
                type="text"
                placeholder="e.g. Bole Cargo Gateway, Addis Ababa"
                value={pickup}
                onChange={(e) => setPickup(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] text-sm text-white px-3.5 py-2.5 outline-none rounded-lg transition-all"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-450 mb-1.5 font-bold">Target Destination Hub</label>
              <input
                type="text"
                placeholder="e.g. Hawassa Industrial Depot"
                value={delivery}
                onChange={(e) => setDelivery(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] text-sm text-white px-3.5 py-2.5 outline-none rounded-lg transition-all"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-450 mb-1.5 font-bold">Calculated Fleet Distance (km)</label>
              <input
                type="number"
                value={distance}
                onChange={(e) => setDistance(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] text-sm text-white px-3.5 py-2.5 outline-none font-mono rounded-lg transition-all"
                min="1"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-450 mb-1.5 font-bold">Guaranteed Loading Payment (USD)</label>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] text-sm text-white px-3.5 py-2.5 outline-none font-mono rounded-lg transition-all"
                min="50"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-[#D4AF37] text-slate-950 py-3.5 text-xs font-mono uppercase tracking-widest font-black rounded-xl border border-[#D4AF37] hover:bg-[#FFE34D] transition-all cursor-pointer shadow-lg shadow-amber-500/10 hover:shadow-amber-500/20"
          >
            Deploy Load to Geofence Boards
          </button>
        </form>
      )}

      {/* Main Dual Grid Pane */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left GIS Interactive Routing Map - Spans 5 Columns */}
        <div className="lg:col-span-12 xl:col-span-5 space-y-4">
          <div className="bg-[#0F172A]/90 border border-slate-800 rounded-xl p-4 shadow-2xl relative">
            <div className="flex items-center justify-between pb-3 border-b border-amber-100/10 mb-3">
              <div>
                <span className="text-[9px] font-mono uppercase text-slate-500 block">GIS Active Transceiver Map</span>
                <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                  {selectedLoad ? `Mapping Load Details` : `Mangad ET Live Telemetry`}
                </span>
              </div>
              <span className="text-[10px] font-mono bg-[#D4AF37]/10 text-[#D4AF37] border border-[#D4AF37]/35 px-2.5 py-1 rounded-md font-bold">
                Live Routing Layer Enabled
              </span>
            </div>

            {selectedLoad ? (
              <div className="space-y-3">
                <LiveStaticMapComponent 
                  pickupLocation={selectedLoad.pickupLoc}
                  deliveryLocation={selectedLoad.deliveryLoc}
                  driverCoords={selectedLoad.driverId ? getDriverCoords({ uid: selectedLoad.driverId, fullName: selectedLoad.assignedDriverName || 'A' } as UserProfile) : undefined}
                  height="340px"
                />

                {/* Focus Metadata Tag */}
                <div className="bg-slate-950/80 border border-slate-850 rounded-xl p-3.5 text-[10px] font-mono space-y-1.5 text-slate-450">
                  <div className="flex justify-between">
                    <span className="text-slate-500 uppercase font-bold">LOAD TITLE:</span>
                    <strong className="text-white uppercase font-bold">{selectedLoad.cargoType}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">PICKUP:</span>
                    <span className="text-slate-200 text-right">{selectedLoad.pickupLoc}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">TARGET:</span>
                    <span className="text-slate-200 text-right">{selectedLoad.deliveryLoc}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">STATUS:</span>
                    <span className="text-[#D4AF37] uppercase font-bold">{selectedLoad.status.replace('_', ' ')}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="border border-slate-850 bg-slate-950/80 rounded-2xl flex flex-col items-center justify-center p-10 text-center text-slate-500 font-mono text-[10px] uppercase gap-2" style={{ height: "340px" }}>
                <Compass className="w-8 h-8 text-slate-700 animate-spin" style={{ animationDuration: '6s' }} />
                <span>Select any posted freight load in the manifest to map real routing vectors.</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Cargo Manifest & Carrier assignment table - Spans 7 Columns */}
        <div className="lg:col-span-12 xl:col-span-7 space-y-4">
          <div className="bg-[#0F172A]/95 border border-amber-200/5 rounded-2xl p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-amber-100/10 mb-4">
              <div className="flex items-center space-x-2">
                <FileSpreadsheet className="w-4 h-4 text-[#D4AF37] stroke-[2px]" />
                <span className="text-xs font-mono uppercase text-[#D4AF37] tracking-widest font-black">✦ Real-time Load Manifest ✦</span>
              </div>
              <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">Matching Active Fleet</span>
            </div>

            {loading ? (
              <div className="py-20 flex flex-col items-center justify-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-[#D4AF37]" />
                <span className="font-mono text-xs text-slate-500">Accessing secure databases...</span>
              </div>
            ) : loads.length === 0 ? (
              <div className="text-center py-20 bg-slate-950/70 border border-slate-850 rounded-2xl max-w-md mx-auto p-4">
                <Compass className="w-10 h-10 text-slate-650 mx-auto mb-3" />
                <p className="text-slate-400 font-mono text-xs">No active transit loads registered under company key.</p>
                <p className="text-slate-505 text-[10px] uppercase tracking-widest mt-1.5">Deploy a new freight order using the button above.</p>
              </div>
            ) : (
              <div className="overflow-x-auto font-sans">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-850 text-[10px] font-mono uppercase tracking-widest text-[#D4AF37] font-bold">
                      <th className="py-3 px-2">Freight specs / route path</th>
                      <th className="py-3 px-2 text-center">Value</th>
                      <th className="py-3 px-2 text-center">Status</th>
                      <th className="py-3 px-2 text-right">Dispatch Control</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50 text-xs">
                    {loads.map((load) => {
                      const isFocused = selectedLoad?.id === load.id;
                      return (
                        <tr 
                          key={load.id} 
                          onClick={() => setSelectedLoad(load)}
                          className={`cursor-pointer transition-all ${
                            isFocused 
                              ? 'bg-[#D4AF37]/5 border-l-2 border-[#D4AF37]' 
                              : 'hover:bg-slate-950/40 border-l-2 border-transparent'
                          }`}
                        >
                          <td className="py-4 px-3 max-w-xs">
                            <span className="block font-bold text-white tracking-wide uppercase text-[11px]">{load.cargoType}</span>
                            <span className="block text-[10px] text-slate-400 mt-1 font-mono leading-relaxed">
                              {load.pickupLoc} ➔ {load.deliveryLoc}
                            </span>
                            <span className="inline-block mt-1 font-mono text-[9px] bg-slate-950 text-slate-400 border border-slate-850 rounded px-1.5 py-0.5">
                              {load.weight} • {load.distance} km
                            </span>
                          </td>
                          <td className="py-4 px-2 text-center font-mono font-bold text-[#D4AF37] text-xs">
                            ${load.price.toLocaleString()}
                          </td>
                          <td className="py-4 px-2 text-center">
                            <span className={`inline-block border text-[8px] font-mono uppercase tracking-widest px-2 py-0.5 rounded-md ${
                              load.status === 'available' ? 'bg-[#D4AF37]/10 border-[#D4AF37]/40 text-[#D4AF37] font-bold' :
                              load.status === 'assigned' ? 'bg-blue-500/10 border-blue-500/40 text-blue-300' :
                              load.status === 'delivered' ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300 font-bold' :
                              'bg-yellow-500/10 border-yellow-500/40 text-yellow-300'
                            }`}>
                              {load.status.replace('_', ' ')}
                            </span>
                            {load.assignedDriverName && (
                              <div className="flex items-center justify-center space-x-1 mt-1 font-mono">
                                <span className="text-[8px] text-slate-500 uppercase tracking-wider">
                                  DRV: {load.assignedDriverName}
                                </span>
                                {load.driverId && onStartChat && (
                                  <button
                                    onClick={() => onStartChat(load.driverId!)}
                                    className="p-1 text-[#D4AF37]/80 hover:text-[#D4AF37] transition-colors cursor-pointer"
                                    title="Message Driver"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5 inline" />
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                          
                          <td className="py-4 px-2 text-right" onClick={(e) => e.stopPropagation()}>
                            {load.status === 'available' ? (
                              assigningLoadId === load.id ? (
                                <div className="flex flex-col items-end space-y-1.5 animate-scaleUp">
                                  <label className="text-[8px] font-mono text-slate-500 uppercase">Geofenced Carrier Matches:</label>
                                  <select
                                    value={selectedDriverId}
                                    onChange={(e) => setSelectedDriverId(e.target.value)}
                                    className="bg-slate-950 border border-slate-800 text-[10px] font-mono text-[#D4AF37] rounded-md px-2 py-1 focus:border-[#D4AF37] outline-none max-w-[170px]"
                                  >
                                    {drivers.length === 0 ? (
                                      <option value="">No Active Drivers</option>
                                    ) : (
                                      drivers.map((drv) => {
                                        // Dynamic Haversine calculation for matching radius warning
                                        const pickupPoint = resolveCoordinates(load.pickupLoc);
                                        const drvPoint = getDriverCoords(drv);
                                        const distanceToLoadingPoint = getHaversineDistanceKm(
                                          pickupPoint.lat,
                                          pickupPoint.lng,
                                          drvPoint.lat,
                                          drvPoint.lng
                                        );

                                        // 150km constraint check for brokers
                                        const isWithinBrokerThreshold = distanceToLoadingPoint <= 150;
                                        const labelStatus = isWithinBrokerThreshold ? '✓ 150k OK' : '⚠️ TOO FAR';

                                        return (
                                          <option key={drv.uid} value={drv.uid} className={isWithinBrokerThreshold ? 'text-emerald-400' : 'text-slate-500'}>
                                            {drv.fullName.split(' ')[0]} ({distanceToLoadingPoint.toFixed(0)}km - {labelStatus})
                                          </option>
                                        );
                                      })
                                    )}
                                  </select>
                                  
                                  <div className="flex gap-1.5">
                                    <button
                                      onClick={() => setAssigningLoadId(null)}
                                      className="text-[9px] font-mono uppercase text-slate-400 bg-slate-950 hover:bg-slate-850 px-2.5 py-1 rounded-md border border-slate-850 cursor-pointer"
                                    >
                                      CLOSE
                                    </button>
                                    <button
                                      onClick={() => handleAssignDriver(load.id)}
                                      disabled={drivers.length === 0}
                                      className="text-[9px] font-mono uppercase font-black text-slate-950 bg-[#D4AF37] hover:bg-[#FFE34D] px-3 py-1 rounded-md border border-[#D4AF37] cursor-pointer shadow-sm"
                                    >
                                      DISPATCH
                                    </button>
                                  </div>

                                  {/* Haversine constraint context explanation inside assignment menu */}
                                  <div className="text-[8px] font-mono text-slate-505 uppercase tracking-wider text-right max-w-[170px] leading-relaxed">
                                    Filters available trucks. Under Phase 4 guidelines, brokers favor drivers of within 150km.
                                  </div>
                                </div>
                              ) : (
                                <button
                                  id={`assign-${load.id}`}
                                  onClick={() => {
                                    setAssigningLoadId(load.id);
                                    setSelectedDriverId(drivers[0]?.uid || '');
                                  }}
                                  className="bg-[#D4AF37] hover:bg-[#FFE34D] text-slate-950 font-black text-[9px] font-mono uppercase tracking-widest px-3 py-1.5 rounded-lg border border-[#D4AF37] transition-all cursor-pointer shadow-sm hover:shadow-[#D4AF37]/10"
                                >
                                  Find Carriers
                                </button>
                              )
                            ) : load.status === 'delivered' && load.documentUrl ? (
                              <div className="flex flex-col items-end gap-1">
                                <a
                                  href={load.documentUrl}
                                  target="_blank"
                                  referrerPolicy="no-referrer"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[9px] font-mono uppercase tracking-wider text-emerald-400 hover:underline"
                                >
                                  <CheckCircle className="w-3" /> FULFILLED SCAN
                                </a>
                              </div>
                            ) : (
                              <span className="text-[9px] font-mono text-slate-500 uppercase tracking-widest inline-flex items-center gap-1">
                                <Activity className="w-3 text-blue-400 animate-pulse" /> Live Tracking
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
