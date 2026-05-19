import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:6000';

export interface OfficeLocation {
  lat: number | null;
  lng: number | null;
  radiusM: number;
}

let cache: { value: OfficeLocation; fetchedAt: number } | null = null;
const CACHE_TTL_MS = 10 * 60 * 1000;

export async function getOfficeLocation(): Promise<OfficeLocation> {
  if (cache && Date.now() - cache.fetchedAt < CACHE_TTL_MS) return cache.value;
  try {
    const token = await SecureStore.getItemAsync('hrms_token');
    const res = await fetch(`${API_URL}/api/v1/config/office-location`, {
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
    if (!res.ok) return { lat: null, lng: null, radiusM: 100 };
    const json = (await res.json()) as OfficeLocation;
    cache = { value: json, fetchedAt: Date.now() };
    return json;
  } catch {
    return { lat: null, lng: null, radiusM: 100 };
  }
}

/**
 * Haversine distance in metres between two coordinates.
 */
export function haversineMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export interface GeofenceCheck {
  withinGeofence: boolean;
  distanceM: number;
  radiusM: number;
  configured: boolean;
}

export async function checkGeofence(coords: { lat: number; lng: number }): Promise<GeofenceCheck> {
  const office = await getOfficeLocation();
  if (office.lat === null || office.lng === null) {
    return { withinGeofence: true, distanceM: 0, radiusM: office.radiusM, configured: false };
  }
  const distanceM = haversineMeters(coords, { lat: office.lat, lng: office.lng });
  return {
    withinGeofence: distanceM <= office.radiusM,
    distanceM,
    radiusM: office.radiusM,
    configured: true,
  };
}
