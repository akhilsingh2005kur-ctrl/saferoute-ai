import { useEffect, useRef, useState } from 'react';
import type { Point, RouteStop } from '../types';
import { config } from '../config';
import { Badge } from './ui';

declare global {
  interface Window { google?: Record<string, any>; __googleMapsPromise?: Promise<void>; }
}

function loadGoogleMaps(key: string): Promise<void> {
  if (window.google?.maps) return Promise.resolve();
  if (window.__googleMapsPromise) return window.__googleMapsPromise;
  window.__googleMapsPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}`;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Google Maps failed to load'));
    document.head.appendChild(s);
  });
  return window.__googleMapsPromise;
}

type Props = {
  stops: RouteStop[];
  position: Point | null;
  anomaly?: boolean;
  routes?: { id: string; name: string; stops: RouteStop[]; color?: string }[];
  height?: number;
};

export default function LiveMap({ stops, position, anomaly = false, routes = [], height = 340 }: Props) {
  const host = useRef<HTMLDivElement | null>(null);
  const [provider, setProvider] = useState<'google' | 'osm'>(config.googleMapsKey ? 'google' : 'osm');
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    if (!host.current || stops.length === 0) return;
    const el = host.current;
    let cancelled = false;
    let cleanup: (() => void) | undefined;

    const start = async () => {
      if (config.googleMapsKey && provider === 'google') {
        try {
          await loadGoogleMaps(config.googleMapsKey);
          if (cancelled || !el) return;
          const g = window.google!.maps;
          const map = new g.Map(el, {
            center: { lat: stops[0].lat, lng: stops[0].lng },
            zoom: 13,
            styles: document.documentElement.classList.contains('dark')
              ? [{ elementType: 'geometry', stylers: [{ color: '#0f1d3d' }] },
                 { elementType: 'labels.text.fill', stylers: [{ color: '#cbd5e1' }] },
                 { elementType: 'roads', stylers: [{ color: '#233660' }] }]
              : undefined,
          });
          routes.forEach(r => {
            if (r.stops.length > 1) new g.Polyline({
              path: r.stops.map(s => ({ lat: s.lat, lng: s.lng })),
              map, strokeColor: r.color ?? '#2563eb', strokeWeight: r.color ? 3 : 4, strokeOpacity: r.color ? 0.5 : 0.9,
            });
          });
          if (stops.length > 1) new g.Polyline({
            path: stops.map(s => ({ lat: s.lat, lng: s.lng })),
            map, strokeColor: '#2563eb', strokeWeight: 5,
          });
          stops.forEach((s, i) => {
            const m = new g.Marker({
              position: { lat: s.lat, lng: s.lng }, map, label: String(i + 1), title: s.name,
            });
            m.addListener('click', () => new g.InfoWindow({ content: `<strong>${s.name}</strong>` }).open({ map, anchor: m }));
          });
          if (position) {
            new g.Marker({
              position, map, title: anomaly ? 'Bus — route deviation' : 'Live bus position',
              icon: { path: g.SymbolPath.CIRCLE, scale: 10, fillColor: anomaly ? '#e11d48' : '#0ea5e9', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 3 },
            });
          }
          const bounds = new g.LatLngBounds();
          [...stops, ...(position ? [position] : [])].forEach(p => bounds.extend({ lat: p.lat, lng: p.lng }));
          map.fitBounds(bounds, { padding: 36 });
          cleanup = () => { /* map element removed by React */ };
          return;
        } catch (e) { setProvider('osm'); setMapError(String(e)); }
      }
      const L = (await import('leaflet')).default;
      await import('leaflet/dist/leaflet.css');
      if (cancelled || !el) return;
      el.innerHTML = '';
      const map = L.map(el, { scrollWheelZoom: true });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors', maxZoom: 18,
      }).addTo(map);
      routes.forEach(r => {
        if (r.stops.length > 1) L.polyline(r.stops.map(s => [s.lat, s.lng] as [number, number]),
          { color: r.color ?? '#60a5fa', weight: r.color ? 3 : 4, opacity: r.color ? 0.5 : 0.9 }).addTo(map);
      });
      if (stops.length > 1) L.polyline(stops.map(s => [s.lat, s.lng] as [number, number]),
        { color: '#2563eb', weight: 5 }).addTo(map);
      stops.forEach((s, i) => {
        L.circleMarker([s.lat, s.lng], { radius: 7, color: '#1d4ed8', weight: 3, fillColor: '#fff', fillOpacity: 1 })
          .bindPopup(`<strong>${i + 1}. ${s.name}</strong>`).addTo(map);
      });
      if (position) {
        L.circleMarker([position.lat, position.lng], {
          radius: 10, color: '#fff', weight: 3,
          fillColor: anomaly ? '#e11d48' : '#0ea5e9', fillOpacity: 1,
        }).bindPopup(anomaly ? 'Bus — route deviation alert' : 'Live bus position').addTo(map);
        if (anomaly) L.circle([position.lat, position.lng], { radius: 250, color: '#e11d48', weight: 1, fillOpacity: 0.15 }).addTo(map);
      }
      const bounds = L.latLngBounds([...stops, ...(position ? [position] : [])].map(p => [p.lat, p.lng] as [number, number]));
      map.fitBounds(bounds, { padding: [36, 36] });
      cleanup = () => { map.remove(); };
    };
    void start();
    return () => { cancelled = true; cleanup?.(); };
  }, [stops, position, anomaly, routes, provider]);

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-navy-700">
        <div ref={host} style={{ height }} className="w-full bg-slate-100 dark:bg-navy-950" aria-label="Interactive bus tracking map" />
        <div className="absolute top-3 left-3 flex items-center gap-2 pointer-events-none">
          <Badge tone={anomaly ? 'red' : 'blue'}>{anomaly ? 'Deviation alert' : 'Live route'}</Badge>
          <span className="rounded-full bg-white/90 dark:bg-navy-900/90 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 shadow-sm">
            {provider === 'google' ? 'Google Maps' : 'OpenStreetMap'}
          </span>
        </div>
      </div>
      {mapError && <p className="text-xs text-amber-600 dark:text-amber-400">Google Maps unavailable ({mapError}); using OpenStreetMap tiles.</p>}
    </div>
  );
}
