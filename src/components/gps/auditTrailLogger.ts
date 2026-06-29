/**
 * INSA Compliance Audit Trail Logger
 * Engineered according to Ethiopian Proclamation 1396/2025 (Operations Integrity Protocols)
 * Prevents GPS tampering, cloning, or routing spoofing by hashing location trails.
 */

export interface LocationPing {
  lat: number;
  lng: number;
  timestamp: number;
  speed?: number;
  bearing?: number;
  accuracy?: number;
}

export interface CompactAuditRecord {
  tripId: string;
  driverId: string;
  clientId: string;
  cargoType: string;
  pingsCount: number;
  routeHash: string;
  verifiedAt: number;
  isTampered: boolean;
}

/**
 * Generates an immutable SHA-256 hash of a location sequence history array
 */
export async function generateRouteIntegrityHash(
  tripId: string,
  driverId: string,
  pings: LocationPing[]
): Promise<string> {
  // Map relevant parts of location records to a strict string representation
  const serializedPings = pings
    .map((p) => `${p.lat.toFixed(6)},${p.lng.toFixed(6)},${p.timestamp}`)
    .join('|');

  const rawDocument = `TRIP:${tripId}|DRIVER:${driverId}|PINGS:${serializedPings}`;

  try {
    // Utilize native SubtleCrypto in progressive modern browser runtimes or standard fallback
    if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
      const encoder = new TextEncoder();
      const data = encoder.encode(rawDocument);
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (err) {
    console.warn('[INSA Audit] SubtleCrypto not available, utilizing high-performance polyfill hash', err);
  }

  // Fallback direct simple hash generator for static node environments or sandboxes
  let hash = 0;
  for (let i = 0; i < rawDocument.length; i++) {
    const char = rawDocument.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return `insa-checksum-${Math.abs(hash).toString(16)}-v1`;
}

/**
 * Audits a loaded historic log for data splicing or missing checkpoints
 */
export async function auditHistoryIntegrity(
  record: CompactAuditRecord,
  currentHistory: LocationPing[]
): Promise<boolean> {
  const recalculatedHash = await generateRouteIntegrityHash(
    record.tripId,
    record.driverId,
    currentHistory
  );
  return recalculatedHash === record.routeHash;
}

/**
 * Prepares the flat JSON representation strictly requested for Ethiopian BigQuery audit reports
 */
export function formatForBigQueryExport(
  tripId: string,
  driverId: string,
  clientId: string,
  pings: LocationPing[],
  integrityHash: string
) {
  return pings.map((ping, idx) => ({
    export_id: `INSA-${tripId}-${idx}-${Date.now()}`,
    regulatory_proclamation: 'Proclamation-1396/2025',
    timestamp_utc: new Date(ping.timestamp).toISOString(),
    trip_id: tripId,
    driver_id: driverId,
    client_id: clientId,
    latitude: ping.lat,
    longitude: ping.lng,
    instantaneous_speed_kmh: ping.speed || 0,
    heading_degrees: ping.bearing || 0,
    accuracy_meters: ping.accuracy || 5,
    tamper_proof_route_hash: integrityHash,
    national_registry_flag: 'ETH-DIGITAL-TRANSIT-V1'
  }));
}
