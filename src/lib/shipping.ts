/**
 * Utilitas Pengiriman Jarak per KM (100% Gratis via OpenStreetMap Nominatim + Haversine)
 */

export interface GeocodeSuggestion {
  display_name: string;
  lat: number;
  lon: number;
}

/**
 * Cari koordinat alamat di Indonesia menggunakan OpenStreetMap Nominatim (gratis)
 */
export async function searchAddressSuggestions(query: string): Promise<GeocodeSuggestion[]> {
  const clean = query.trim();
  if (clean.length < 4) return [];

  const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=id&limit=5&q=${encodeURIComponent(
    clean
  )}`;

  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
    },
  });

  if (!res.ok) return [];
  const data = (await res.json()) as Array<{
    display_name: string;
    lat: string;
    lon: string;
  }>;

  return data.map((item) => ({
    display_name: item.display_name,
    lat: parseFloat(item.lat),
    lon: parseFloat(item.lon),
  }));
}

/**
 * Hitung jarak Haversine (km) dikali faktor jalan 1.25x (sama persis dengan rumus server Postgres)
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 1.25 * 100) / 100;
}

/**
 * Hitung ongkos kirim berdasarkan jarak per km dan tarif minimum
 */
export function calculateShippingFeeByKm(
  distanceKm: number,
  perKmFee: number,
  minFee: number
): number {
  return Math.max(minFee, Math.ceil(distanceKm) * perKmFee);
}
