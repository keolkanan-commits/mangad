/**
 * Haversine Formula & GIS Utilities for Mangad Logistics
 * Optimizes distance queries on client-side for ultra-low latency & 3G efficiency.
 * Earth Radius R = 6371 km
 * 
 * Highly optimized for 10,000+ daily active drivers with bounding-box pre-filtering.
 */

export interface Coordinates {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371;
const CACHE_SIZE = 10000; // LRU cache for distance calculations

// Simple LRU cache for distance calculations
class DistanceCache {
  private maxSize: number;
  public cache: Map<string, number>;

  constructor(maxSize = CACHE_SIZE) {
    this.maxSize = maxSize;
    this.cache = new Map();
  }

  /**
   * Generate cache key from two coordinates
   * Rounds to 4 decimals to group nearby pings
   */
  makeKey(lat1: number, lng1: number, lat2: number, lng2: number): string {
    const round = (n: number) => Math.round(n * 10000) / 10000;
    return `${round(lat1)},${round(lng1)}-${round(lat2)},${round(lng2)}`;
  }

  getDistance(lat1: number, lng1: number, lat2: number, lng2: number): number | null {
    const key = this.makeKey(lat1, lng1, lat2, lng2);
    if (this.cache.has(key)) {
      const val = this.cache.get(key)!;
      this.cache.delete(key);
      this.cache.set(key, val); // Move to end (LRU)
      return val;
    }
    return null;
  }

  set(lat1: number, lng1: number, lat2: number, lng2: number, value: number) {
    const key = this.makeKey(lat1, lng1, lat2, lng2);
    
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
      }
    }

    this.cache.set(key, value);
  }
}

const distanceCache = new DistanceCache();

// ─────────────────────────────────────────────────────────────────────────
// CORE HAVERSINE CALCULATION
// ─────────────────────────────────────────────────────────────────────────

/**
 * Calculate great-circle distance between two coordinates
 */
export const haversineDistance = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  // Check cache first
  const cached = distanceCache.getDistance(lat1, lng1, lat2, lng2);
  if (cached !== null) return cached;

  // Convert degrees to radians
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const lat1Rad = toRad(lat1);
  const lat2Rad = toRad(lat2);
  const deltaLat = toRad(lat2 - lat1);
  const deltaLng = toRad(lng2 - lng1);

  // Haversine formula
  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1Rad) * Math.cos(lat2Rad) * Math.sin(deltaLng / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = EARTH_RADIUS_KM * c;

  // Cache result
  distanceCache.set(lat1, lng1, lat2, lng2, distance);

  return distance;
};

// Backwards-compatible alias for existing imports
export function calculateDistance(coord1: Coordinates, coord2: Coordinates): number {
  return haversineDistance(coord1.lat, coord1.lng, coord2.lat, coord2.lng);
}

// ─────────────────────────────────────────────────────────────────────────
// BEARING CALCULATION (Direction Heading)
// ─────────────────────────────────────────────────────────────────────────

/**
 * Calculate bearing (direction) from point A to point B
 * Returns compass heading in degrees (0° = North, 90° = East, etc.)
 */
export const calculateBearing = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;

  const lat1Rad = toRad(lat1);
  const lat2Rad = toRad(lat2);
  const deltaLng = toRad(lng2 - lng1);

  const y = Math.sin(deltaLng) * Math.cos(lat2Rad);
  const x =
    Math.cos(lat1Rad) * Math.sin(lat2Rad) -
    Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(deltaLng);

  const bearingRad = Math.atan2(y, x);
  const bearingDeg = toDeg(bearingRad);

  // Normalize to 0-360 range
  return (bearingDeg + 360) % 360;
};

// ─────────────────────────────────────────────────────────────────────────
// RADIUS FILTERING (10,000+ drivers efficiently)
// ─────────────────────────────────────────────────────────────────────────

/**
 * Filter drivers within a maximum radius of a center point
 * Highly optimized for 10,000+ drivers by bounding box pre-filtering
 */
export const getDriversWithinRadius = <T extends { currentLocation?: Coordinates | null }>(
  drivers: T[],
  center: Coordinates,
  radiusKm: number
): T[] => {
  if (!drivers || drivers.length === 0) return [];

  const { lat: centerLat, lng: centerLng } = center;

  // Rough bounding box (pre-filter ~80% of drivers instantly)
  // 1 degree latitude ≈ 111 km
  const boundingBoxLat = (radiusKm / 111);
  const boundingBoxLng = (radiusKm / (111 * Math.cos((centerLat * Math.PI) / 180)));

  const inBoundingBox = drivers.filter((driver) => {
    if (!driver.currentLocation) return false;

    const { lat, lng } = driver.currentLocation;
    return (
      Math.abs(lat - centerLat) <= boundingBoxLat &&
      Math.abs(lng - centerLng) <= boundingBoxLng
    );
  });

  // Precise Haversine filtering on bounding box results only
  return inBoundingBox.filter((driver) => {
    const { lat, lng } = driver.currentLocation!;
    const distance = haversineDistance(centerLat, centerLng, lat, lng);
    return distance <= radiusKm;
  });
};

// Backwards-compatible alias for existing imports
export function filterDriversWithinRadius<T extends { currentLocation?: Coordinates | null }>(
  center: Coordinates,
  drivers: T[],
  radiusKm: number = 50
): T[] {
  return getDriversWithinRadius(drivers, center, radiusKm);
}

// ─────────────────────────────────────────────────────────────────────────
// GEOFENCE DETECTION (Town Boundary Checking)
// ─────────────────────────────────────────────────────────────────────────

/**
 * Detect if driver has entered/exited a town boundary
 */
export const detectCurrentTown = (
  driver: { currentLocation?: Coordinates | null },
  townCenters: Record<string, Coordinates>,
  radiusKm = 15
): string | null => {
  if (!driver.currentLocation) return null;

  const { lat, lng } = driver.currentLocation;

  for (const [townName, center] of Object.entries(townCenters)) {
    const distance = haversineDistance(lat, lng, center.lat, center.lng);
    if (distance <= radiusKm) {
      return townName;
    }
  }

  return null;
};

// ─────────────────────────────────────────────────────────────────────────
// ETA CALCULATION
// ─────────────────────────────────────────────────────────────────────────

/**
 * Estimate time of arrival based on distance and average speed
 */
export const calculateETA = (distanceKm: number, averageSpeedKmh = 60): number => {
  if (distanceKm <= 0 || averageSpeedKmh <= 0) return 0;
  const hours = distanceKm / averageSpeedKmh;
  return Math.round(hours * 60); // Convert to minutes
};

/**
 * Format ETA into human-readable string
 */
export const formatETA = (minutes: number): string => {
  if (minutes < 1) return "< 1 min";
  if (minutes < 60) return `${Math.round(minutes)} min`;
  
  const hours = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return `${hours}h ${mins}min`;
};

// Backwards-compatible alias for existing imports
export function estimateETA(
  distanceKm: number,
  avgSpeedKmh = 45,
  terrainCoefficient = 1.2
): { durationMinutes: number; formattedEta: string } {
  if (distanceKm <= 0) {
    return { durationMinutes: 0, formattedEta: 'Arrived' };
  }

  const baselineHours = distanceKm / avgSpeedKmh;
  const realHours = baselineHours * terrainCoefficient;
  const durationMinutes = Math.round(realHours * 60);

  let formattedEta = '';
  if (durationMinutes < 60) {
    formattedEta = `${durationMinutes} mins`;
  } else {
    const hours = Math.floor(durationMinutes / 60);
    const mins = durationMinutes % 60;
    formattedEta = mins > 0 ? `${hours} hr ${mins} mins` : `${hours} hr`;
  }

  return { durationMinutes, formattedEta };
}

// ─────────────────────────────────────────────────────────────────────────
// BATCH OPERATIONS
// ─────────────────────────────────────────────────────────────────────────

/**
 * Sort drivers by distance from a center point
 */
export const sortByDistance = <T extends { currentLocation?: Coordinates | null }>(
  drivers: T[],
  center: Coordinates
): T[] => {
  const { lat: centerLat, lng: centerLng } = center;

  return [...drivers].sort((a, b) => {
    if (!a.currentLocation || !b.currentLocation) return 0;

    const distA = haversineDistance(
      centerLat,
      centerLng,
      a.currentLocation.lat,
      a.currentLocation.lng
    );

    const distB = haversineDistance(
      centerLat,
      centerLng,
      b.currentLocation.lat,
      b.currentLocation.lng
    );

    return distA - distB;
  });
};

/**
 * Get drivers sorted by distance, with distance included
 */
export const getDriversWithDistance = <T extends { currentLocation?: Coordinates | null }>(
  drivers: T[],
  center: Coordinates
): Array<{ driver: T; distance: number }> => {
  const { lat: centerLat, lng: centerLng } = center;

  return drivers
    .map((driver) => {
      if (!driver.currentLocation) return null;

      const distance = haversineDistance(
        centerLat,
        centerLng,
        driver.currentLocation.lat,
        driver.currentLocation.lng
      );

      return { driver, distance };
    })
    .filter((item): item is { driver: T; distance: number } => item !== null)
    .sort((a, b) => a.distance - b.distance);
};

// ─────────────────────────────────────────────────────────────────────────
// PERFORMANCE UTILITIES
// ─────────────────────────────────────────────────────────────────────────

/**
 * Clear distance cache (call after 100+ map pan operations)
 * Prevents memory bloat from accumulated cache entries
 */
export const clearDistanceCache = () => {
  distanceCache.cache.clear();
  console.log("Distance cache cleared");
};

/**
 * Get cache statistics (for debugging performance)
 */
export const getCacheStats = () => {
  return {
    cacheSize: distanceCache.cache.size,
    maxSize: CACHE_SIZE,
    percentFull: ((distanceCache.cache.size / CACHE_SIZE) * 105).toFixed(2) + "%"
  };
};

/**
 * Debounce function utility (for filter updates)
 */
export const debounce = (fn: (...args: any[]) => void, delay = 300) => {
  let timeoutId: any;
  return (...args: any[]) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
};
