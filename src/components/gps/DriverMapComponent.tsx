import React, { useState, useEffect, useRef } from 'react';
import { useLeafletLoader } from './useLeafletLoader';
import { calculateDistance, filterDriversWithinRadius, Coordinates } from './haversineUtils';
import { Truck, MapPin, Search, Filter, RefreshCw, Layers, Award, User, Smartphone } from 'lucide-react';

export interface DriverData {
  id: string;
  name: string;
  plate: string;
  phone: string;
  status: 'on-duty' | 'idle' | 'offline';
  currentLocation: Coordinates;
  currentTown: string;
  cargoType: string[];
  rating: number;
  totalTrips: number;
  lastPingAt: number;
}

// Sample Ethiopian logistics mock coordinates around major hubs
const MOCK_DRIVERS: DriverData[] = [
  {
    id: 'DRV-401',
    name: 'Almaz Tadesse',
    plate: 'AA-3-A7854',
    phone: '+251 912 34 5678',
    status: 'on-duty',
    currentLocation: { lat: 9.02, lng: 38.74 }, // Addis Ababa (Bole Area)
    currentTown: 'Addis Ababa',
    cargoType: ['fruits', 'grains'],
    rating: 4.9,
    totalTrips: 452,
    lastPingAt: Date.now() - 3000
  },
  {
    id: 'DRV-402',
    name: 'Bekele Shiferaw',
    plate: 'ET-3-B9210',
    phone: '+251 909 88 1122',
    status: 'idle',
    currentLocation: { lat: 9.04, lng: 38.76 }, // Addis Ababa (Megenagna Area)
    currentTown: 'Addis Ababa',
    cargoType: ['fertilizer', 'cement'],
    rating: 4.7,
    totalTrips: 312,
    lastPingAt: Date.now() - 15000
  },
  {
    id: 'DRV-403',
    name: 'Yonas Kebede',
    plate: 'AA-3-B0014',
    phone: '+251 930 45 6789',
    status: 'on-duty',
    currentLocation: { lat: 8.54, lng: 39.27 }, // Adama (Expressway entrance)
    currentTown: 'Adama',
    cargoType: ['textiles', 'grains'],
    rating: 4.8,
    totalTrips: 189,
    lastPingAt: Date.now() - 6000
  },
  {
    id: 'DRV-404',
    name: 'Fatuma Mohammed',
    plate: 'OR-3-C1224',
    phone: '+251 977 12 3456',
    status: 'idle',
    currentLocation: { lat: 8.555, lng: 39.29 }, // Adama (Major logistics terminal)
    currentTown: 'Adama',
    cargoType: ['fruits', 'vegetables'],
    rating: 4.9,
    totalTrips: 520,
    lastPingAt: Date.now() - 8000
  },
  {
    id: 'DRV-405',
    name: 'Chala Demisse',
    plate: 'SN-3-A1090',
    phone: '+251 911 00 2211',
    status: 'offline',
    currentLocation: { lat: 7.05, lng: 38.49 }, // Hawassa
    currentTown: 'Hawassa',
    cargoType: ['textiles', 'fish'],
    rating: 4.5,
    totalTrips: 94,
    lastPingAt: Date.now() - 3600000
  },
  {
    id: 'DRV-406',
    name: 'Solomon Gebre',
    plate: 'ET-3-A0091',
    phone: '+251 913 45 4545',
    status: 'on-duty',
    currentLocation: { lat: 11.08, lng: 39.74 }, // Kombolcha Hub
    currentTown: 'Kombolcha',
    cargoType: ['steel', 'machinery'],
    rating: 4.6,
    totalTrips: 271,
    lastPingAt: Date.now() - 4000
  }
];

// Helper to generate a massive array of simulated drivers to prove 2,000+ marker load capacity
function generateMassSimulatedDrivers(baseList: DriverData[], count: number = 2000): DriverData[] {
  const result: DriverData[] = [...baseList];
  const cargoPool = [['grains'], ['cement', 'steel'], ['fruits', 'vegetables'], ['textiles'], ['machinery']];
  const townPool = ['Addis Ababa', 'Adama', 'Hawassa', 'Kombolcha', 'Dire Dawa', 'Bahir Dar'];
  
  for (let i = baseList.length; i < count; i++) {
    // Generate within regional corridor latitudes (from Addis to Djibouti)
    const offsetLat = (Math.random() - 0.5) * 3.5;
    const offsetLng = (Math.random() - 0.5) * 4.5;
    const baseTown = townPool[i % townPool.length];
    
    // Core centers
    let lat = 9.01 + offsetLat;
    let lng = 38.79 + offsetLng;

    result.push({
      id: `DRV-${400 + i}`,
      name: `Driver Sim-${i}`,
      plate: `ET-3-X${1000 + i}`,
      phone: `+251 9${Math.floor(10000000 + Math.random() * 90000000)}`,
      status: i % 3 === 0 ? 'on-duty' : i % 3 === 1 ? 'idle' : 'offline',
      currentLocation: { lat, lng },
      currentTown: baseTown,
      cargoType: cargoPool[i % cargoPool.length],
      rating: parseFloat((4.0 + Math.random() * 1.0).toFixed(1)),
      totalTrips: Math.floor(10 + Math.random() * 600),
      lastPingAt: Date.now() - Math.floor(Math.random() * 180000)
    });
  }
  return result;
}

export default function DriverMapComponent() {
  const { isReady, error } = useLeafletLoader();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const clusterGroupRef = useRef<any>(null);

  // States
  const [drivers, setDrivers] = useState<DriverData[]>([]);
  const [filteredDrivers, setFilteredDrivers] = useState<DriverData[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  
  // Filtering states
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [cargoFilter, setCargoFilter] = useState<string>('all');
  const [selectedTown, setSelectedTown] = useState<string>('all');
  const [useGeofenceCenter, setUseGeofenceCenter] = useState<boolean>(false);
  const [geofenceRadius, setGeofenceRadius] = useState<number>(50); // km

  // Statistics
  const [renderLatency, setRenderLatency] = useState<number>(0);
  const [selectedDriver, setSelectedDriver] = useState<DriverData | null>(null);

  // Addis Ababa coordinates reference
  const adisCenter: Coordinates = { lat: 9.03, lng: 38.74 };

  // Load and populate simulated fleet
  useEffect(() => {
    // Generate massive 2,000+ driver stack to stress test marker renders
    const generated = generateMassSimulatedDrivers(MOCK_DRIVERS, 2100);
    setDrivers(generated);
    setLoading(false);
  }, []);

  // Sync / Filtering Logic
  useEffect(() => {
    if (drivers.length === 0) return;

    let result = [...drivers];

    // Status Check
    if (statusFilter !== 'all') {
      result = result.filter(d => d.status === statusFilter);
    }

    // Cargo Check
    if (cargoFilter !== 'all') {
      result = result.filter(d => d.cargoType.includes(cargoFilter));
    }

    // Town Scope
    if (selectedTown !== 'all' && !useGeofenceCenter) {
      result = result.filter(d => d.currentTown === selectedTown || d.name.includes(selectedTown));
    }

    // Manual/Text Query Filters
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        d => d.name.toLowerCase().includes(q) || d.plate.toLowerCase().includes(q) || d.phone.includes(q)
      );
    }

    // Advanced Haversine Radial Filtering Check
    if (useGeofenceCenter) {
      result = filterDriversWithinRadius(adisCenter, result, geofenceRadius);
    }

    setFilteredDrivers(result);
  }, [drivers, searchQuery, statusFilter, cargoFilter, selectedTown, useGeofenceCenter, geofenceRadius]);

  // Leaflet rendering lifecycle
  useEffect(() => {
    if (!isReady || !mapContainerRef.current || filteredDrivers.length === 0) return;

    const startTimer = performance.now();
    const L = (window as any).L;

    // Build map instance if not initiated
    if (!mapRef.current) {
      mapRef.current = L.map(mapContainerRef.current, {
        center: [9.01, 38.79],
        zoom: 7,
        zoomControl: true,
        fadeAnimation: true
      });

      // Free OpenStreetMap CartoDB Dark/Light Tiles (matching theme specifications)
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '© OpenStreetMap contributors © CartoDB',
        maxZoom: 19
      }).addTo(mapRef.current);
    }

    // Ensure cluster layer is clean
    if (clusterGroupRef.current) {
      mapRef.current.removeLayer(clusterGroupRef.current);
    }

    // Create Leaflet.markercluster instance safely
    clusterGroupRef.current = L.markerClusterGroup({
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false,
      zoomToBoundsOnClick: true,
      maxClusterRadius: 50, // pixel radius clustering filter
    });

    // Populate cluster group with Leaflet markers
    filteredDrivers.forEach(driver => {
      const { lat, lng } = driver.currentLocation;
      if (!lat || !lng) return;

      // Select high-performance marker icon based on carrier status
      const markerColor = 
        driver.status === 'on-duty' ? '#10B981' : 
        driver.status === 'idle' ? '#EAB308' : '#64748B';

      // Create interactive native DivIcon to bypass asset image caching delays
      const customIcon = L.divIcon({
        html: `<div class="w-4 h-4 rounded-full border border-black shadow-lg" style="background-color: ${markerColor};"></div>`,
        className: 'custom-leaflet-div-icon',
        iconSize: [16, 16],
        iconAnchor: [8, 8]
      });

      const lfMarker = L.marker([lat, lng], { icon: customIcon });

      // Append clean metadata details to marker popup windows
      const popupHtml = `
        <div class="text-slate-900 font-sans p-1 text-xs max-w-[200px]" id="popup-${driver.id}">
          <p class="font-bold text-slate-950 uppercase text-[9px] tracking-wider font-mono">Carrier Tracker</p>
          <p class="font-bold text-sm mt-0.5">${driver.name}</p>
          <p class="text-slate-550 font-mono text-[10px]">${driver.plate}</p>
          <hr class="my-1.5 border-slate-100" />
          <p class="text-[10px] text-slate-600">Cargo: <span class="font-medium text-slate-800">${driver.cargoType.join(', ')}</span></p>
          <p class="text-[10px] text-slate-600 mt-0.5">Rating: <span class="font-semibold text-amber-500">★ ${driver.rating}</span> • Total: ${driver.totalTrips}</p>
          <div class="mt-2 text-center">
            <button class="bg-slate-900 text-white font-mono text-[9px] px-2.5 py-1 rounded cursor-pointer font-bold inline-block" onclick="window.dispatchEvent(new CustomEvent('select-map-driver', {detail: '${driver.id}'}))">
              Audit Operations
            </button>
          </div>
        </div>
      `;

      lfMarker.bindPopup(popupHtml);
      clusterGroupRef.current.addLayer(lfMarker);
    });

    // Mount cluster group into Map container
    mapRef.current.addLayer(clusterGroupRef.current);

    // Dynamic latency check to fulfill requirements
    const endTimer = performance.now();
    setRenderLatency(Math.round(endTimer - startTimer));

    // Cleanup hook on dependency shifts
    return () => {
      // Intentionally retain map instance to prevent flickering, and only clean markers layer
    };
  }, [isReady, filteredDrivers]);

  // Handle interaction triggers across leaflet markers
  useEffect(() => {
    const handleSelectEvent = (e: any) => {
      const match = drivers.find(d => d.id === e.detail);
      if (match) {
        setSelectedDriver(match);
        // Pan and center smooth
        if (mapRef.current) {
          mapRef.current.setView([match.currentLocation.lat, match.currentLocation.lng], 12, { animate: true });
        }
      }
    };

    window.addEventListener('select-map-driver', handleSelectEvent);
    return () => window.removeEventListener('select-map-driver', handleSelectEvent);
  }, [drivers]);

  if (error) {
    return (
      <div className="bg-red-950/20 border border-red-900 rounded-xl p-6 text-center text-red-400">
        Failed to load GPS Leaflet integrations. Technical error: {error}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* 2,000+ stress test stats banner */}
      <div className="bg-[#1E293B] border border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-[#FFD700]/10 border border-[#FFD700]/20 text-[#FFD700] rounded-lg">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider font-mono">Dynamic Fleet Clustering Widget</h3>
            <p className="text-[10px] text-slate-400 font-sans">Simulated 2,100 driver terminals mapping real-time Haversine proximity grids</p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-right">
          <div className="bg-slate-950/40 px-3 py-1.5 rounded border border-slate-800 font-mono text-[10px] text-slate-400">
            TOTAL POOL: <span className="text-white font-bold ml-1">{drivers.length}</span>
          </div>
          <div className="bg-slate-950/40 px-3 py-1.5 rounded border border-slate-800 font-mono text-[10px] text-slate-400">
            RENDER LATENCY: <span className="text-emerald-400 font-bold ml-1">{renderLatency}ms</span>
          </div>
        </div>
      </div>

      {/* Control panel layouts */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Sidebar filters */}
        <div className="lg:col-span-1 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4 shadow-xl">
          <h4 className="text-xs font-bold text-slate-200 uppercase tracking-widest font-mono border-b border-slate-800 pb-2 flex items-center gap-2">
            <Filter className="w-3.5 h-3.5" /> Filter Parameters
          </h4>

          {/* Text input search */}
          <div className="space-y-1">
            <label className="text-[10px] font-mono uppercase text-slate-400">Search Driver / Plate</label>
            <div className="relative">
              <input
                type="text"
                placeholder="Ex: Bekele, AA-3-A..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500 pl-8"
              />
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-3" />
            </div>
          </div>

          {/* Status selector */}
          <div className="space-y-1">
            <label className="text-[10px] font-mono uppercase text-slate-400">Availability Status</label>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-2 text-xs text-slate-300 focus:outline-none focus:border-amber-500"
            >
              <option value="all">All Statuses</option>
              <option value="on-duty">On Duty (In-Transit)</option>
              <option value="idle">Idle (Waiting Cargo)</option>
              <option value="offline">Offline</option>
            </select>
          </div>

          {/* Cargo selector */}
          <div className="space-y-1">
            <label className="text-[10px] font-mono uppercase text-slate-400">Cargo Capabilities</label>
            <select
              value={cargoFilter}
              onChange={e => setCargoFilter(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-2 text-xs text-slate-300 focus:outline-none focus:border-amber-500"
            >
              <option value="all">Any Cargo Compatibility</option>
              <option value="grains">Grains</option>
              <option value="fruits">Fruits & Veg</option>
              <option value="cement">Cement</option>
              <option value="fertilizer">Fertilizer</option>
              <option value="steel">Steel</option>
            </select>
          </div>

          {/* Proximity / Haversine checkbox */}
          <div className="pt-2 border-t border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono text-slate-300">Haversine Radius Toggle</span>
              <input
                type="checkbox"
                checked={useGeofenceCenter}
                onChange={e => setUseGeofenceCenter(e.target.checked)}
                className="w-4 h-4 rounded border-slate-800 text-amber-500 focus:ring-0 accent-amber-500 cursor-pointer"
              />
            </div>

            {useGeofenceCenter && (
              <div className="space-y-2.5 animate-fadeIn">
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span>Radius Range limit:</span>
                  <span className="text-white font-bold">{geofenceRadius} km</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="150"
                  step="10"
                  value={geofenceRadius}
                  onChange={e => setGeofenceRadius(parseInt(e.target.value, 10))}
                  className="w-full accent-amber-500 h-1 bg-slate-850 rounded-lg appearance-none cursor-pointer"
                />
                <p className="text-[9px] text-slate-500 font-sans italic text-left">
                  Filters drivers within {geofenceRadius}km of Addis Ababa central hub (Bole).
                </p>
              </div>
            )}
          </div>

          {/* Reset Filters */}
          <button
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('all');
              setCargoFilter('all');
              setSelectedTown('all');
              setUseGeofenceCenter(false);
            }}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-950 border border-slate-800 hover:border-slate-700 hover:text-white text-slate-400 rounded text-xs tracking-wide uppercase font-mono cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reset Parameters
          </button>
        </div>

        {/* Map Stage container */}
        <div className="lg:col-span-3 h-[450px] relative rounded-xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-950">
          {!isReady && (
            <div className="absolute inset-0 z-20 bg-slate-950 flex flex-col items-center justify-center text-center p-6 space-y-3">
              <div className="w-10 h-10 rounded-full border-t-2 border-amber-500 animate-spin"></div>
              <p className="font-mono text-[11px] text-slate-400 uppercase tracking-widest">
                Initializing Leaflet OSM Engine & Spider Clusters...
              </p>
            </div>
          )}

          <div ref={mapContainerRef} className="w-full h-full z-10" />

          {/* Bottom telemetry HUD overlay */}
          <div className="absolute bottom-3 right-3 bg-slate-950/90 backdrop-blur border border-slate-800 rounded px-2.5 py-1 text-[9px] font-mono text-slate-400 uppercase pointer-events-none shadow-xl flex items-center gap-1.5 z-20">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
            <span>OSM Raster Grid Loaded • {filteredDrivers.length} matching nodes shown</span>
          </div>
        </div>
      </div>

      {/* Selected Driver Inspection Sheet */}
      {selectedDriver && (
        <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-5 shadow-2xl animate-slideUp">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-xl">
                <Truck className="w-6 h-6 animate-pulse" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white tracking-tight">{selectedDriver.name}</h3>
                <p className="text-xs text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: selectedDriver.status === 'on-duty' ? '#10B981' : '#EAB308' }} />
                  {selectedDriver.plate} • {selectedDriver.status.toUpperCase()}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-left">
              <div className="bg-slate-950/40 px-3 py-1.5 rounded border border-slate-850 font-sans text-xs">
                <span className="text-[10px] font-mono uppercase text-slate-500 block">Proximity Radius</span>
                <span className="text-white font-bold">{calculateDistance(adisCenter, selectedDriver.currentLocation).toFixed(1)} km</span>
              </div>
              <div className="bg-slate-950/40 px-3 py-1.5 rounded border border-slate-850 font-sans text-xs">
                <span className="text-[10px] font-mono uppercase text-slate-500 block">Fleet Trips</span>
                <span className="text-white font-bold">{selectedDriver.totalTrips} completed</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 text-xs font-sans text-slate-400">
            <div className="space-y-1">
              <span className="text-[10px] font-mono block text-slate-500 uppercase">Cargo Specifications</span>
              <p className="text-slate-200 capitalize font-medium">{selectedDriver.cargoType.join(', ')}</p>
            </div>
            <div className="space-y-1">
              <span className="text-[10px] font-mono block text-slate-500 uppercase">Operational Territory</span>
              <p className="text-slate-200 font-medium">{selectedDriver.currentTown}</p>
            </div>
            <div className="space-y-1 flex items-center justify-between md:justify-end gap-2.5">
              <div>
                <span className="text-[10px] font-mono block text-slate-500 uppercase md:text-right">Contact Hub</span>
                <p className="text-slate-200 font-medium font-mono">{selectedDriver.phone}</p>
              </div>
              <button 
                onClick={() => setSelectedDriver(null)}
                className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded font-mono text-[10px] cursor-pointer"
              >
                Clear HUD
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
