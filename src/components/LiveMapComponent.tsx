import React, { useState, useEffect, useRef } from 'react';
import { APIProvider, Map, AdvancedMarker, Pin, useMap, useMapsLibrary, useAdvancedMarkerRef, InfoWindow } from '@vis.gl/react-google-maps';
import { Truck, MapPin, AlertTriangle, Navigation, RefreshCw } from 'lucide-react';

// Expose API Key from environment compiled by Vite
const API_KEY =
  process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
  (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
  '';

const hasValidKey = Boolean(API_KEY) && API_KEY !== '';

// Geographic Coordinates Registry for simulation fallback and precise city geocodes
export const GEOGRAPHIC_REGISTRY: Record<string, { lat: number; lng: number }> = {
  'Addis Ababa': { lat: 9.01, lng: 38.79 },
  'Hawassa': { lat: 7.05, lng: 38.49 },
  'Djibouti': { lat: 11.60, lng: 43.14 },
  'Kaliti': { lat: 8.95, lng: 38.76 },
  'Mercato': { lat: 9.03, lng: 38.74 },
  'Adama': { lat: 8.54, lng: 39.27 },
  'Kombolcha': { lat: 11.08, lng: 39.74 },
  'Ensaro': { lat: 9.77, lng: 38.85 }
};

// Translates any location description into coordinates
export function resolveCoordinates(locationStr: string): { lat: number; lng: number } {
  if (!locationStr) return { lat: 9.01, lng: 38.79 };
  const str = locationStr.toLowerCase();
  for (const [key, coords] of Object.entries(GEOGRAPHIC_REGISTRY)) {
    if (str.includes(key.toLowerCase())) {
      return coords;
    }
  }
  return { lat: 9.01, lng: 38.79 }; // Fallback to Capital City Center
}

// Haversine formula calculation for radius and geographical distance logic
export function getHaversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth Mean Radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Directions polyline layer drawing between origin and destination via computeRoutes API
function RouteDisplay({ origin, destination }: {
  origin: google.maps.LatLngLiteral;
  destination: google.maps.LatLngLiteral;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    if (!routesLib || !map || !origin || !destination) return;

    // Remove obsolete line references
    polylinesRef.current.forEach(p => p.setMap(null));
    polylinesRef.current = [];

    routesLib.Route.computeRoutes({
      origin,
      destination,
      travelMode: 'DRIVING',
      fields: ['path', 'viewport'],
    }).then(({ routes }) => {
      if (routes?.[0]) {
        const newPolylines = routes[0].createPolylines();
        newPolylines.forEach(p => {
          p.setOptions({
            strokeColor: '#FFD700', // Mangad ET Gold theme accent
            strokeOpacity: 0.9,
            strokeWeight: 4.5,
          });
          p.setMap(map);
        });
        polylinesRef.current = newPolylines;
        if (routes[0].viewport) {
          map.fitBounds(routes[0].viewport);
        }
      }
    }).catch(err => {
      console.warn("Directions routing API draw fallback: API not authorized or key lacks routes endpoint", err);
      // Fallback simple direct geodesic dashed indicator
      const fallbackLine = new google.maps.Polyline({
        path: [origin, destination],
        strokeColor: '#FFD700',
        strokeOpacity: 0.6,
        strokeWeight: 3,
        icons: [{
          icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, scale: 2 },
          offset: '0',
          repeat: '10px'
        }]
      });
      fallbackLine.setMap(map);
      polylinesRef.current = [fallbackLine];

      // Auto fit basic viewpoint bounds
      const bounds = new google.maps.LatLngBounds();
      bounds.extend(origin);
      bounds.extend(destination);
      map.fitBounds(bounds);
    });

    return () => {
      polylinesRef.current.forEach(p => p.setMap(null));
    };
  }, [routesLib, map, origin.lat, origin.lng, destination.lat, destination.lng]);

  return null;
}

// A custom MapCircle helper that leverages the vanilla google.maps.Circle API
function MapCircle({
  center,
  radius,
  strokeColor,
  strokeOpacity = 0.5,
  strokeWeight = 1.5,
  fillColor,
  fillOpacity = 0.12
}: {
  center: google.maps.LatLngLiteral;
  radius: number;
  strokeColor: string;
  strokeOpacity?: number;
  strokeWeight?: number;
  fillColor: string;
  fillOpacity?: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map || !center) return;

    const circleInstance = new google.maps.Circle({
      map,
      center,
      radius,
      strokeColor,
      strokeOpacity,
      strokeWeight,
      fillColor,
      fillOpacity,
    });

    return () => {
      circleInstance.setMap(null);
    };
  }, [map, center.lat, center.lng, radius, strokeColor, strokeOpacity, strokeWeight, fillColor, fillOpacity]);

  return null;
}

interface LiveMapComponentProps {
  pickupLocation?: string;
  deliveryLocation?: string;
  driverCoords?: { lat: number; lng: number };
  height?: string;
  mapId?: string;
  showDeliveryGeofence?: boolean;
  deliveryGeofenceRadius?: number; // in meters
  showDriverGeofence?: boolean;
  driverGeofenceRadius?: number; // in meters
}

export default function LiveMapComponent({
  pickupLocation = "",
  deliveryLocation = "",
  driverCoords,
  height = "380px",
  mapId = "MANGAD_DISPATCH_MAP",
  showDeliveryGeofence = true,
  deliveryGeofenceRadius = 15000, // 15 km default delivery geofenced target
  showDriverGeofence = true,
  driverGeofenceRadius = 50000 // 50 km default driver available load radius
}: LiveMapComponentProps) {
  
  const pickupPoint = pickupLocation ? resolveCoordinates(pickupLocation) : null;
  const deliveryPoint = deliveryLocation ? resolveCoordinates(deliveryLocation) : null;
  
  // Setup interactive info-windows for targets
  const [pickupMarkerRef, pickupMarker] = useAdvancedMarkerRef();
  const [deliveryMarkerRef, deliveryMarker] = useAdvancedMarkerRef();
  const [driverMarkerRef, driverMarker] = useAdvancedMarkerRef();

  const [openInfoWindow, setOpenInfoWindow] = useState<'pickup' | 'delivery' | 'driver' | null>(null);

  // If we are missing a functional key, render the elegant 4K styled vector tracker overlay
  if (!hasValidKey) {
    const driverPoint = driverCoords;
    return (
      <div className="relative w-full rounded-xl overflow-hidden border border-slate-800 bg-[#050B14] p-4 flex flex-col justify-between select-none" style={{ minHeight: height }}>
        {/* Subtle grid pattern background */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b12_1px,transparent_1px),linear-gradient(to_bottom,#1e293b12_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none" />
        
        {/* SVG Map Canvas */}
        <svg className="absolute inset-0 w-full h-full select-none" xmlns="http://www.w3.org/2000/svg">
          {/* Compass rose accent */}
          <g transform="translate(45, 45)" className="opacity-25 text-slate-500">
            <circle cx="0" cy="0" r="18" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2 2" />
            <line x1="0" y1="-22" x2="0" y2="22" stroke="currentColor" strokeWidth="1" />
            <line x1="-22" y1="0" x2="22" y2="0" stroke="currentColor" strokeWidth="1" />
            <text x="-4" y="-25" className="text-[8px] font-mono font-bold" fill="currentColor">N</text>
          </g>

          {/* Connection grid lines */}
          <path 
            d={`M ${10 + 0 * 80} ${90 - 0.4 * 80} L ${10 + 0.3 * 80} ${90 - 0.2 * 80}`} 
            fill="none" 
            stroke="#1e293b" 
            strokeWidth="0.5" 
            strokeDasharray="4 4" 
            className="opacity-40"
          />

          {/* Geographic Hub Nodes */}
          {Object.entries(GEOGRAPHIC_REGISTRY).map(([name, coords]) => {
            const cx = 10 + ((coords.lng - 37.5) / 6.0) * 80;
            const cy = 90 - ((coords.lat - 6.5) / 6.0) * 80;
            return (
              <g key={name} className="opacity-35">
                <circle cx={`${cx}%`} cy={`${cy}%`} r="3" fill="#475569" />
                <text x={`${cx}%`} y={`${cy - 2}%`} className="text-[7.5px] font-mono text-slate-500 fill-current text-center" textAnchor="middle">
                  {name}
                </text>
              </g>
            );
          })}

          {/* Route corridor trace lines */}
          {pickupPoint && deliveryPoint && (
            <>
              <line 
                x1={`${10 + ((pickupPoint.lng - 37.5) / 6.0) * 80}%`} 
                y1={`${90 - ((pickupPoint.lat - 6.5) / 6.0) * 80}%`} 
                x2={`${10 + ((deliveryPoint.lng - 37.5) / 6.0) * 80}%`} 
                y2={`${90 - ((deliveryPoint.lat - 6.5) / 6.0) * 80}%`} 
                stroke="#FFD700" 
                strokeWidth="2" 
                strokeDasharray="5 5"
                className="animate-[dash_20s_linear_infinite]"
                style={{ strokeDashoffset: 100 }}
              />
              <line 
                x1={`${10 + ((pickupPoint.lng - 37.5) / 6.0) * 80}%`} 
                y1={`${90 - ((pickupPoint.lat - 6.5) / 6.0) * 80}%`} 
                x2={`${10 + ((deliveryPoint.lng - 37.5) / 6.0) * 80}%`} 
                y2={`${90 - ((deliveryPoint.lat - 6.5) / 6.0) * 80}%`} 
                stroke="#FFD700" 
                strokeWidth="6" 
                className="opacity-15 blur-[2px]"
              />
            </>
          )}

          {/* Pickup representation */}
          {pickupPoint && (
            <g>
              <circle 
                cx={`${10 + ((pickupPoint.lng - 37.5) / 6.0) * 80}%`} 
                cy={`${90 - ((pickupPoint.lat - 6.5) / 6.0) * 80}%`} 
                r="6" 
                fill="#FFD700" 
                className="animate-ping opacity-25" 
              />
              <circle 
                cx={`${10 + ((pickupPoint.lng - 37.5) / 6.0) * 80}%`} 
                cy={`${90 - ((pickupPoint.lat - 6.5) / 6.0) * 80}%`} 
                r="4" 
                fill="#FFD700" 
              />
            </g>
          )}

          {/* Delivery representation */}
          {deliveryPoint && (
            <g>
              <circle 
                cx={`${10 + ((deliveryPoint.lng - 37.5) / 6.0) * 80}%`} 
                cy={`${90 - ((deliveryPoint.lat - 6.5) / 6.0) * 80}%`} 
                r="4" 
                fill="#475569" 
              />
              <circle 
                cx={`${10 + ((deliveryPoint.lng - 37.5) / 6.0) * 80}%`} 
                cy={`${90 - ((deliveryPoint.lat - 6.5) / 6.0) * 80}%`} 
                r="6" 
                fill="none" 
                stroke="#475569" 
                strokeWidth="1.5" 
              />
            </g>
          )}

          {/* Driver representation */}
          {driverPoint && (
            <g>
              <circle 
                cx={`${10 + ((driverPoint.lng - 37.5) / 6.0) * 80}%`} 
                cy={`${90 - ((driverPoint.lat - 6.5) / 6.0) * 80}%`} 
                r="10" 
                fill="#3B82F6" 
                className="animate-ping opacity-20" 
              />
              <circle 
                cx={`${10 + ((driverPoint.lng - 37.5) / 6.0) * 80}%`} 
                cy={`${90 - ((driverPoint.lat - 6.5) / 6.0) * 80}%`} 
                r="5" 
                fill="#3B82F6" 
                stroke="#FFFFFF" 
                strokeWidth="1.5"
              />
            </g>
          )}
        </svg>

        {/* Header details overlay */}
        <div className="relative z-10 flex items-start justify-between">
          <div className="bg-[#0b1329]/95 border border-slate-800 p-2.5 rounded-lg backdrop-blur">
            <span className="text-[8px] font-mono uppercase tracking-widest text-[#FFD700] font-black block">CORRIDOR MONITOR ACTIVE</span>
            <h4 className="text-[10px] font-sans font-bold text-white mt-0.5">
              {pickupLocation || "Origin"} ➔ {deliveryLocation || "Destination"}
            </h4>
            {pickupPoint && deliveryPoint && (
              <p className="text-[9px] font-mono text-slate-400 mt-1">
                Est. Corridor Distance: <strong className="text-white font-bold">{Math.round(getHaversineDistanceKm(pickupPoint.lat, pickupPoint.lng, deliveryPoint.lat, deliveryPoint.lng))} KM</strong>
              </p>
            )}
          </div>

          <div className="bg-[#0b1329]/95 border border-slate-800 px-2 py-1 rounded text-[8px] font-mono text-emerald-400 flex items-center gap-1.5 backdrop-blur">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>VECTOR GIS MODE</span>
          </div>
        </div>

        {/* Telemetry info cards at bottom */}
        <div className="relative z-10 flex items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            {pickupLocation && (
              <div className="text-[9px] font-mono bg-slate-900/90 border border-slate-800/80 px-2.5 py-1 rounded text-slate-300">
                <span className="text-[#FFD700] font-bold">L:</span> {pickupLocation} ({pickupPoint?.lat.toFixed(2)}°, {pickupPoint?.lng.toFixed(2)}°)
              </div>
            )}
            {deliveryLocation && (
              <div className="text-[9px] font-mono bg-slate-900/90 border border-slate-800/80 px-2.5 py-1 rounded text-slate-300">
                <span className="text-slate-400 font-bold">D:</span> {deliveryLocation} ({deliveryPoint?.lat.toFixed(2)}°, {deliveryPoint?.lng.toFixed(2)}°)
              </div>
            )}
          </div>

          <span className="text-[8px] font-mono uppercase bg-slate-950/90 text-[#FFD700] border border-[#FFD700]/30 px-2 py-0.5 rounded backdrop-blur max-w-xs text-right leading-relaxed">
            ⚡ Mangad ET Corridor Intelligent Vector Map Tracker
          </span>
        </div>
      </div>
    );
  }

  // Reactive theme checker to match Google Maps details with global user theme selections
  const [isLightTheme, setIsLightTheme] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const checkTheme = () => {
      const root = window.document.documentElement;
      setIsLightTheme(root.classList.contains('light-theme'));
    };
    checkTheme();
    
    const observer = new MutationObserver(checkTheme);
    observer.observe(window.document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  // Set coordinates to center the viewport on
  const centerPoint = pickupPoint || driverCoords || { lat: 9.01, lng: 38.79 };

  return (
    <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-[#0A0F1D] shadow-inner" style={{ height }}>
      <APIProvider apiKey={API_KEY} version="weekly">
        <Map
          defaultCenter={centerPoint}
          defaultZoom={7.5}
          mapId={mapId}
          disableDefaultUI={false}
          style={{ width: '100%', height: '100%' }}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        >
          {/* E. Assigned Highlighted Geofenced Delivery Target Zone */}
          {deliveryPoint && showDeliveryGeofence && (
            <MapCircle
              center={deliveryPoint}
              radius={deliveryGeofenceRadius}
              strokeColor={isLightTheme ? '#059669' : '#10B981'}
              strokeOpacity={0.7}
              strokeWeight={2}
              fillColor={isLightTheme ? '#10B981' : '#059669'}
              fillOpacity={0.15}
            />
          )}

          {/* F. Assigned Surrounding Driver Dispatch Match Geofence Zone */}
          {driverCoords && showDriverGeofence && (
            <MapCircle
              center={driverCoords}
              radius={driverGeofenceRadius}
              strokeColor={isLightTheme ? '#b45309' : '#FFD700'}
              strokeOpacity={0.4}
              strokeWeight={1.2}
              fillColor={isLightTheme ? '#b45309' : '#FFD700'}
              fillOpacity={0.06}
            />
          )}

          {/* A. Gold Pickup Marker (Origin Cargo Location) */}
          {pickupPoint && (
            <>
              <AdvancedMarker
                ref={pickupMarkerRef}
                position={pickupPoint}
                onClick={() => setOpenInfoWindow('pickup')}
                title="Freight Origin"
              >
                <div className="w-8 h-8 bg-[#FFD700] rounded-full border-2 border-[#0F172A] flex items-center justify-center shadow-lg text-[#0F172A] hover:scale-110 transition-transform">
                  <MapPin className="w-4 h-4" />
                </div>
              </AdvancedMarker>
              
              {openInfoWindow === 'pickup' && (
                <InfoWindow anchor={pickupMarker} onCloseClick={() => setOpenInfoWindow(null)}>
                  <div className="text-slate-900 p-1 font-sans text-xs max-w-[200px]">
                    <p className="font-bold text-slate-950 uppercase text-[10px] tracking-wider text-yellow-600 font-mono">Freight Source</p>
                    <p className="mt-1 font-semibold">{pickupLocation || 'Bole Airport Terminals'}</p>
                    <p className="text-[10px] text-slate-500 font-mono mt-0.5">Lat: {pickupPoint.lat.toFixed(4)}, Lng: {pickupPoint.lng.toFixed(4)}</p>
                  </div>
                </InfoWindow>
              )}
            </>
          )}

          {/* B. Green Delivery Marker (Destination Destination Location) */}
          {deliveryPoint && (
            <>
              <AdvancedMarker
                ref={deliveryMarkerRef}
                position={deliveryPoint}
                onClick={() => setOpenInfoWindow('delivery')}
                title="Freight Target"
              >
                <div className="w-8 h-8 bg-emerald-500 rounded-lg border-2 border-[#0F172A] flex items-center justify-center shadow-lg text-white hover:scale-110 transition-transform">
                  <MapPin className="w-4 h-4" />
                </div>
              </AdvancedMarker>

              {openInfoWindow === 'delivery' && (
                <InfoWindow anchor={deliveryMarker} onCloseClick={() => setOpenInfoWindow(null)}>
                  <div className="text-slate-900 p-1 font-sans text-xs max-w-[200px]">
                    <p className="font-bold text-emerald-600 uppercase text-[10px] tracking-wider font-mono">Destination Portal</p>
                    <p className="mt-1 font-semibold">{deliveryLocation || 'Delivery Site'}</p>
                    <p className="text-[10px] text-slate-500 font-mono mt-0.5">Lat: {deliveryPoint.lat.toFixed(4)}, Lng: {deliveryPoint.lng.toFixed(4)}</p>
                    <p className="text-[9px] text-emerald-600 font-mono mt-1 font-bold">● Assigned 15km Delivery Geofence active</p>
                  </div>
                </InfoWindow>
              )}
            </>
          )}

          {/* C. Dynamic Blue Truck Marker (Current Driver Tracker location) */}
          {driverCoords && (
            <>
              <AdvancedMarker
                ref={driverMarkerRef}
                position={driverCoords}
                onClick={() => setOpenInfoWindow('driver')}
                title="Assigned Fleet Carrier"
              >
                <div className="w-9 h-9 bg-blue-500 rounded-full border-2 border-white flex items-center justify-center shadow-2xl text-white animate-bounce">
                  <Truck className="w-4 h-4" />
                </div>
              </AdvancedMarker>

              {openInfoWindow === 'driver' && (
                <InfoWindow anchor={driverMarker} onCloseClick={() => setOpenInfoWindow(null)}>
                  <div className="text-slate-900 p-1 font-sans text-xs max-w-[180px]">
                    <p className="font-bold text-blue-600 uppercase text-[10px] tracking-wider font-mono">Assigned Carrier Node</p>
                    <p className="mt-1 font-semibold">GZO Fleet Transponder</p>
                    <p className="text-[10px] text-slate-500 font-mono mt-0.5">GPS: {driverCoords.lat.toFixed(4)}, {driverCoords.lng.toFixed(4)}</p>
                  </div>
                </InfoWindow>
              )}
            </>
          )}

          {/* D. Compute & overlay polyline map route */}
          {pickupPoint && deliveryPoint && (
            <RouteDisplay origin={pickupPoint} destination={deliveryPoint} />
          )}

        </Map>
      </APIProvider>

      {/* Floating Status Display bar overlays */}
      <div className="absolute bottom-3 left-3 bg-[#0F172A]/90 backdrop-blur border border-slate-800 rounded px-2.5 py-1 text-[9px] font-mono text-slate-400 uppercase pointer-events-none shadow-xl flex items-center gap-1.5 z-10">
        <span className="w-1.5 h-1.5 rounded-full bg-[#FFD700] animate-ping"></span>
        <span>Google Maps Enterprise API Route layer Loaded</span>
      </div>

    </div>
  );
}
