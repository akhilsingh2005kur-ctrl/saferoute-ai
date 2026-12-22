import type { Point, RouteStop } from '../types';

const EARTH = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in metres. */
export function distanceMetres(a: Point, b: Point): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Shortest distance in metres from p to segment ab. */
function toSegment(p: Point, a: Point, b: Point): number {
  const ax = a.lat * 111000, ay = a.lng * 108500;
  const bx = b.lat * 111000, by = b.lng * 108500;
  const px = p.lat * 111000, py = p.lng * 108500;
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Minimum distance from GPS point to any segment of the planned route. */
export function deviationMetres(p: Point, stops: RouteStop[]): number {
  if (stops.length < 2) return 0;
  let min = Infinity;
  for (let i = 0; i < stops.length - 1; i++) {
    min = Math.min(min, toSegment(p, stops[i], stops[i + 1]));
  }
  return Math.round(min);
}

/** Remaining route distance from the nearest segment, plus distance to final stop. */
export function remainingDistanceMetres(p: Point, stops: RouteStop[]): number {
  if (stops.length < 2) return 0;
  let best = { dist: Infinity, index: 0 };
  for (let i = 0; i < stops.length - 1; i++) {
    const d = toSegment(p, stops[i], stops[i + 1]);
    if (d < best.dist) best = { dist: d, index: i };
  }
  let total = distanceMetres(p, stops[best.index + 1]);
  for (let i = best.index + 1; i < stops.length - 1; i++) {
    total += distanceMetres(stops[i], stops[i + 1]);
  }
  return total;
}

/** Predictive ETA from historical average duration and remaining distance fraction. */
export function predictEta(
  p: Point,
  stops: RouteStop[],
  historicalMinutes: number[],
  startedAt?: string | null,
): { minutes: number; basis: 'historical + remaining distance' | 'historical' | 'elapsed' } {
  const avg = historicalMinutes.length
    ? historicalMinutes.reduce((a, b) => a + b, 0) / historicalMinutes.length
    : 24;
  if (stops.length < 2) return { minutes: Math.ceil(avg), basis: 'historical' };

  let total = 0;
  for (let i = 0; i < stops.length - 1; i++) total += distanceMetres(stops[i], stops[i + 1]);
  const left = remainingDistanceMetres(p, stops);
  const fraction = total > 0 ? Math.min(1, left / total) : 1;
  let minutes = Math.max(1, Math.ceil(avg * fraction));

  // Blend with observed elapsed time so an unusually slow trip is not under-estimated.
  if (startedAt) {
    const elapsed = (Date.now() - new Date(startedAt).getTime()) / 60000;
    if (elapsed > 2) minutes = Math.max(minutes, Math.ceil((avg * fraction + elapsed * fraction) / 2));
  }
  return { minutes, basis: 'historical + remaining distance' };
}
