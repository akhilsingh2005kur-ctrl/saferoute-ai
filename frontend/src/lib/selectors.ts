import type { Snapshot, Trip } from '../types';

export const durationMinutes = (t: Trip): number | null =>
  t.started_at && t.ended_at
    ? Math.round(((new Date(t.ended_at).getTime() - new Date(t.started_at).getTime()) / 60000) * 10) / 10
    : null;

export function completedTripDurations(data: Snapshot, routeId?: string) {
  return data.trips
    .filter(t => t.status === 'completed' && (!routeId || t.route_id === routeId))
    .map(durationMinutes)
    .filter((x): x is number => x !== null && x > 0);
}

export function tripBoardCount(data: Snapshot, tripId: string) {
  return data.studentStatuses.filter(s => s.trip_id === tripId && (s.status === 'on_board' || s.status === 'dropped')).length;
}

export function busOfTrip(data: Snapshot, trip: Trip) {
  return data.buses.find(b => b.id === trip.bus_id);
}

export function driverOfTrip(data: Snapshot, trip: Trip) {
  return data.drivers.find(d => d.id === trip.driver_id);
}

export function routeOfTrip(data: Snapshot, trip: Trip) {
  return data.routes.find(r => r.id === trip.route_id);
}

export function stopById(data: Snapshot, id: string | null) {
  return data.routes.flatMap(r => r.stops).find(s => s.id === id);
}
