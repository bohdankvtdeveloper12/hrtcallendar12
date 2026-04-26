/**
 * Opens system maps with a free-text query (address or place name).
 */
export function mapsSearchUrlForQuery(query: string): string {
  const q = query.trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

/** Opens maps at an exact coordinate (pin from the board). */
export function mapsUrlForLatLng(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;
}
