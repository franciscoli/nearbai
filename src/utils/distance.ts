import type { Coordinates } from '../types/restaurant';

const EARTH_RADIUS_KM = 6371;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function calculateDistanceKm(from: Coordinates, to: Coordinates): number {
  const dLat = toRadians(to.latitude - from.latitude);
  const dLon = toRadians(to.longitude - from.longitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export function formatDistance(distanceKm: number): string {
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
}

function pointToSegmentDistanceKm(
  point: Coordinates,
  start: Coordinates,
  end: Coordinates
): number {
  const cosLat = Math.cos(toRadians(point.latitude));
  const px = point.longitude * cosLat;
  const py = point.latitude;
  const ax = start.longitude * cosLat;
  const ay = start.latitude;
  const bx = end.longitude * cosLat;
  const by = end.latitude;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;

  let t = 0;
  if (lenSq > 0) {
    t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  }

  const closest: Coordinates = {
    latitude: start.latitude + t * (end.latitude - start.latitude),
    longitude: start.longitude + t * (end.longitude - start.longitude),
  };

  return calculateDistanceKm(point, closest);
}

export function calculateDistanceToPathKm(point: Coordinates, path: Coordinates[]): number {
  if (path.length === 0) return Infinity;
  if (path.length === 1) return calculateDistanceKm(point, path[0]);

  let minKm = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    const d = pointToSegmentDistanceKm(point, path[i], path[i + 1]);
    if (d < minKm) minKm = d;
  }
  return minKm;
}
