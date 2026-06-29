import React, { useState, useEffect, useRef } from 'react';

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

// Pure client-side mathematical Haversine formula calculation (preventing expensive distance matrix calls)
export function getHaversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth Mean Radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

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

interface LiveStaticMapComponentProps {
  pickupLocation?: string;
  deliveryLocation?: string;
  driverCoords?: { lat: number; lng: number };
  height?: string;
  isOffline?: boolean;
}

export default function LiveStaticMapComponent({
  pickupLocation = '',
  deliveryLocation = '',
  driverCoords,
  height = '350px',
  isOffline = false
}: LiveStaticMapComponentProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const [leafletLoaded, setLeafletLoaded] = useState(false);

  const pickupPoint = pickupLocation ? resolveCoordinates(pickupLocation) : null;
  const deliveryPoint = deliveryLocation ? resolveCoordinates(deliveryLocation) : null;
  const driverPoint = driverCoords;

  // Determine Map Focus / Center Location
  let mapCenter = { lat: 9.01, lng: 38.79 };
  if (driverCoords) {
    mapCenter = driverCoords;
  } else if (pickupPoint) {
    mapCenter = pickupPoint;
  } else if (deliveryPoint) {
    mapCenter = deliveryPoint;
  }

  // Check for Leaflet availability periodically if not loaded immediately
  useEffect(() => {
    let active = true;
    const checkLeaflet = () => {
      if (!active) return;
      if (typeof window !== 'undefined' && (window as any).L) {
        setLeafletLoaded(true);
      } else {
        setTimeout(checkLeaflet, 150);
      }
    };
    checkLeaflet();
    return () => {
      active = false;
    };
  }, []);

  // Initialize and update Leaflet Map
  useEffect(() => {
    if (!leafletLoaded || !mapContainerRef.current) return;

    const L = (window as any).L;
    if (!L) return;

    // Remove existing map instance if any
    if (mapInstanceRef.current) {
      try {
        mapInstanceRef.current.remove();
      } catch (e) {
        console.warn("Failed to remove old map instance", e);
      }
      mapInstanceRef.current = null;
    }

    // Initialize Map
    const map = L.map(mapContainerRef.current, {
      center: [mapCenter.lat, mapCenter.lng],
      zoom: 6,
      zoomControl: true,
      attributionControl: false
    });

    mapInstanceRef.current = map;

    // Use a high-fidelity premium dark theme tile layer matching Mangad ET
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
    }).addTo(map);

    const markers: any[] = [];

    // 1. Gold marker for Pickup location
    if (pickupPoint) {
      const goldIcon = L.divIcon({
        className: 'custom-leaflet-icon-pickup',
        html: `<div class="w-5 h-5 rounded-full bg-amber-500 border-2 border-slate-950 shadow-lg flex items-center justify-center font-mono text-[9px] text-slate-950 font-bold animate-pulse">L</div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10]
      });
      L.marker([pickupPoint.lat, pickupPoint.lng], { icon: goldIcon })
        .bindPopup(`<strong class="text-slate-900 font-bold">Pickup Node:</strong> <br/> ${pickupLocation}`)
        .addTo(map);
      markers.push([pickupPoint.lat, pickupPoint.lng]);
    }

    // 2. Slate marker for Delivery location
    if (deliveryPoint) {
      const slateIcon = L.divIcon({
        className: 'custom-leaflet-icon-delivery',
        html: `<div class="w-5 h-5 rounded-full bg-slate-400 border-2 border-slate-950 shadow-lg flex items-center justify-center font-mono text-[9px] text-slate-950 font-bold">D</div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10]
      });
      L.marker([deliveryPoint.lat, deliveryPoint.lng], { icon: slateIcon })
        .bindPopup(`<strong class="text-slate-900 font-bold">Delivery Node:</strong> <br/> ${deliveryLocation}`)
        .addTo(map);
      markers.push([deliveryPoint.lat, deliveryPoint.lng]);
    }

    // 3. Blue pulsing beacon for Driver coords
    if (driverPoint) {
      const driverIcon = L.divIcon({
        className: 'custom-leaflet-icon-driver',
        html: `<div class="relative w-6 h-6 flex items-center justify-center">
          <div class="absolute w-6 h-6 bg-blue-500 rounded-full animate-ping opacity-30"></div>
          <div class="w-4 h-4 bg-blue-500 border-2 border-white rounded-full shadow-md"></div>
        </div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });
      L.marker([driverPoint.lat, driverPoint.lng], { icon: driverIcon })
        .bindPopup(`<strong class="text-slate-900 font-bold">In-Transit Carrier:</strong> <br/> GPS Position updated in real-time`)
        .addTo(map);
      markers.push([driverPoint.lat, driverPoint.lng]);
    }

    // 4. Draw Polyline Corridor connecting endpoints
    if (pickupPoint && deliveryPoint) {
      const polyline = L.polyline([
        [pickupPoint.lat, pickupPoint.lng],
        [deliveryPoint.lat, deliveryPoint.lng]
      ], {
        color: '#F59E0B',
        weight: 3,
        opacity: 0.8,
        dashArray: '6, 8',
        lineCap: 'round'
      }).addTo(map);

      // Fit bounds to show both origin and destination perfectly
      try {
        map.fitBounds(polyline.getBounds(), { padding: [40, 40] });
      } catch (e) {
        console.warn("Could not fit bounds of polyline", e);
      }
    } else if (markers.length > 0) {
      try {
        const bounds = L.latLngBounds(markers);
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 10 });
      } catch (e) {
        console.warn("Could not fit markers bounds", e);
      }
    }

    return () => {
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch (e) {
          console.warn("Clean up failed for mapInstance", e);
        }
        mapInstanceRef.current = null;
      }
    };
  }, [leafletLoaded, pickupLocation, deliveryLocation, driverCoords]);

  const estDistance = pickupPoint && deliveryPoint 
    ? getHaversineDistanceKm(pickupPoint.lat, pickupPoint.lng, deliveryPoint.lat, deliveryPoint.lng)
    : 0;

  return (
    <div 
      className="relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950/60 shadow-inner flex flex-col justify-between"
      style={{ height }}
    >
      {/* Interactive Map element */}
      <div 
        ref={mapContainerRef} 
        className="w-full h-full z-10"
        style={{ height: '100%', minHeight: '100%' }}
      >
        {!leafletLoaded && (
          <div className="w-full h-full bg-[#050B14] flex flex-col items-center justify-center p-4">
            <div className="w-8 h-8 rounded-full border-2 border-[#FFD700] border-t-transparent animate-spin mb-3"></div>
            <span className="text-xs font-mono text-[#FFD700] uppercase tracking-widest animate-pulse">
              Calibrating Leaflet Radar System...
            </span>
          </div>
        )}
      </div>

      {/* Floating Overlays */}
      <div className="absolute top-3 left-3 z-20 pointer-events-none">
        <div className="bg-[#0b1329]/95 border border-slate-800 p-2.5 rounded-lg backdrop-blur shadow-xl pointer-events-auto">
          <span className="text-[8px] font-mono uppercase tracking-widest text-[#FFD700] font-black block">CORRIDOR MONITOR ACTIVE</span>
          <h4 className="text-[10px] font-sans font-bold text-white mt-0.5">
            {pickupLocation || "Origin"} ➔ {deliveryLocation || "Destination"}
          </h4>
          {estDistance > 0 && (
            <p className="text-[9px] font-mono text-slate-400 mt-1">
              Est. Corridor Distance: <strong className="text-white font-bold">{Math.round(estDistance)} KM</strong>
            </p>
          )}
        </div>
      </div>

      <div className="absolute top-3 right-3 z-20 pointer-events-none">
        <div className="bg-[#0b1329]/95 border border-slate-800 px-2.5 py-1.5 rounded text-[8px] font-mono text-emerald-400 flex items-center gap-1.5 backdrop-blur shadow-xl">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>INTERACTIVE LEAFLET RADAR</span>
        </div>
      </div>

      <div className="absolute bottom-3 left-3 right-3 z-20 pointer-events-none flex flex-wrap gap-2 justify-between items-center">
        <div className="flex flex-col gap-1 pointer-events-auto">
          {pickupLocation && pickupPoint && (
            <div className="text-[9px] font-mono bg-slate-950/95 border border-slate-800/80 px-2 py-0.5 rounded text-slate-300">
              <span className="text-[#FFD700] font-bold">L:</span> {pickupLocation} ({pickupPoint.lat.toFixed(2)}°, {pickupPoint.lng.toFixed(2)}°)
            </div>
          )}
          {deliveryLocation && deliveryPoint && (
            <div className="text-[9px] font-mono bg-slate-950/95 border border-slate-800/80 px-2 py-0.5 rounded text-slate-300">
              <span className="text-slate-400 font-bold">D:</span> {deliveryLocation} ({deliveryPoint.lat.toFixed(2)}°, {deliveryPoint.lng.toFixed(2)}°)
            </div>
          )}
        </div>

        <span className="text-[8px] font-mono uppercase bg-slate-950/95 text-[#FFD700] border border-[#FFD700]/30 px-2.5 py-1 rounded backdrop-blur max-w-xs text-right leading-relaxed shadow-lg">
          🗺️ Drag, Pan & Zoom to track fleet
        </span>
      </div>
    </div>
  );
}
