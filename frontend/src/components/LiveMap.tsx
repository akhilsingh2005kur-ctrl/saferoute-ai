import { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import type { Point, RouteStop } from '../types';
import { config } from '../config';
import { cx, dateTime, relativeTime } from './ui';

declare global {
  interface Window { google?: Record<string, any>; __googleMapsPromise?: Promise<void>; }
}

export type MapRoute = { id: string; name: string; stops: RouteStop[]; color?: string };

type Props = {
  /** Primary route drawn highlighted with numbered stop pins. */
  stops: RouteStop[];
  /** Live bus position; null until the driver's first GPS ping arrives. */
  position: Point | null;
  anomaly?: boolean;
  /** Other routes drawn as muted dashed background lines. */
  routes?: MapRoute[];
  height?: number;
  updatedAt?: string | null;
  className?: string;
  emptyTitle?: string;
  emptyText?: string;
};

const OSM_ATTRIBUTION = '&copy; OpenStreetMap contributors';

function loadGoogleMaps(key: string): Promise<void> {
  if (window.google?.maps) return Promise.resolve();
  if (window.__googleMapsPromise) return window.__googleMapsPromise;
  window.__googleMapsPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}`;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { window.__googleMapsPromise = undefined; reject(new Error('Google Maps failed to load')); };
    document.head.appendChild(s);
  });
  return window.__googleMapsPromise;
}

const stopIconHtml = (index: number, last: boolean) =>
  `<span class="sr-stop-pin${last ? ' is-end' : ''}">${index + 1}</span>`;
const busIconHtml = (anomaly: boolean) =>
  `<span class="sr-bus-pin${anomaly ? ' is-alert' : ''}"></span>`;

export default function LiveMap({
  stops, position, anomaly = false, routes = [], height = 340, updatedAt, className,
  emptyTitle = 'No route to display', emptyText = 'Add stops to a route to see it on the map.',
}: Props) {
  const host = useRef<HTMLDivElement | null>(null);
  const [googleFailed, setGoogleFailed] = useState(false);
  const useGoogle = Boolean(config.googleMapsKey) && !googleFailed;
  const [leafletError, setLeafletError] = useState<string | null>(null);
  const [ready, setReady] = useState(0);

  // Leaflet refs (kept stable across realtime refreshes so the map never flickers).
  const mapRef = useRef<any>(null);
  const LRef = useRef<any>(null);
  const stopsLayerRef = useRef<any>(null);
  const busLayerRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const devCircleRef = useRef<any>(null);
  const drawnKeyRef = useRef('');
  const fittedStopsKeyRef = useRef('');

  const stopsRef = useRef(stops);
  stopsRef.current = stops;
  const routesRef = useRef(routes);
  routesRef.current = routes;
  const positionRef = useRef(position);
  positionRef.current = position;

  const stopsKey = useMemo(
    () => stops.map(s => `${s.id}:${s.seq}:${s.lat}:${s.lng}:${s.name}`).join('|'),
    [stops],
  );
  const routesKey = useMemo(
    () => routes.map(r => `${r.id}:${r.stops.map(s => `${s.id}:${s.lat}:${s.lng}`).join(',')}`).join('|'),
    [routes],
  );
  const hasContent = stops.length > 0 || position !== null;
  const leafletEnabled = !useGoogle && hasContent;

  // ---------------------------------------------------------------- Leaflet
  useEffect(() => {
    if (!leafletEnabled) return;
    const el = host.current;
    if (!el) return;
    let cancelled = false;
    let localMap: any = null;
    let observer: ResizeObserver | undefined;

    (async () => {
      try {
        const L = (await import('leaflet')).default;
        await import('leaflet/dist/leaflet.css');
        if (cancelled || !el) return;
        el.innerHTML = '';
        const map = L.map(el, { zoomControl: false, scrollWheelZoom: true, minZoom: 3, worldCopyJump: true });
        localMap = map;
        L.control.zoom({ position: 'bottomright' }).addTo(map);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: OSM_ATTRIBUTION, maxZoom: 19 }).addTo(map);
        mapRef.current = map;
        LRef.current = L;
        stopsLayerRef.current = L.layerGroup().addTo(map);
        busLayerRef.current = L.layerGroup().addTo(map);
        markerRef.current = null;
        devCircleRef.current = null;
        drawnKeyRef.current = '';
        fittedStopsKeyRef.current = '';
        setLeafletError(null);
        setReady(n => n + 1);
        observer = new ResizeObserver(() => { map.invalidateSize(); });
        observer.observe(el);
      } catch {
        if (!cancelled) setLeafletError('Map tiles could not be loaded.');
      }
    })();

    return () => {
      cancelled = true;
      observer?.disconnect();
      if (localMap) { try { localMap.remove(); } catch { /* already removed */ } }
      mapRef.current = null;
      LRef.current = null;
      stopsLayerRef.current = null;
      busLayerRef.current = null;
      markerRef.current = null;
      devCircleRef.current = null;
      drawnKeyRef.current = '';
      fittedStopsKeyRef.current = '';
    };
  }, [leafletEnabled]);

  // Static layers: route lines + stop pins. Only redrawn when route geometry changes.
  useEffect(() => {
    if (!leafletEnabled || !ready) return;
    const L = LRef.current;
    const map = mapRef.current;
    const layer = stopsLayerRef.current;
    if (!L || !map || !layer) return;
    const key = `${stopsKey}||${routesKey}`;
    if (drawnKeyRef.current === key) return;
    drawnKeyRef.current = key;

    layer.clearLayers();
    const drawRoute = (list: RouteStop[], muted: boolean) => {
      if (list.length < 2) return;
      const pts = list.map(s => [s.lat, s.lng] as [number, number]);
      if (!muted) {
        L.polyline(pts, { color: '#ffffff', weight: 10, opacity: 0.85, lineCap: 'round', lineJoin: 'round' }).addTo(layer);
      }
      L.polyline(pts, {
        color: muted ? '#94a3b8' : '#2563eb',
        weight: muted ? 3 : 5,
        opacity: muted ? 0.45 : 1,
        dashArray: muted ? '6 8' : undefined,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(layer);
    };

    routesRef.current.forEach(r => drawRoute(r.stops, true));
    const primary = stopsRef.current;
    drawRoute(primary, false);

    primary.forEach((s, i) => {
      const last = i === primary.length - 1;
      const icon = L.divIcon({
        className: 'sr-div-icon',
        html: stopIconHtml(i, last),
        iconSize: [26, 26],
        iconAnchor: [13, 13],
        popupAnchor: [0, -14],
      });
      const marker = L.marker([s.lat, s.lng], { icon, title: s.name, keyboard: false });
      const popup = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = `${i + 1}. ${s.name}${last ? ' · final stop' : ''}`;
      const coord = document.createElement('div');
      coord.textContent = `${s.lat.toFixed(5)}, ${s.lng.toFixed(5)}`;
      coord.style.opacity = '0.7';
      coord.style.fontSize = '11px';
      popup.append(strong, coord);
      marker.bindPopup(popup);
      marker.addTo(layer);
    });

    const fitKey = `${stopsKey}|${positionRef.current ? 'p' : 'n'}`;
    if (primary.length && fittedStopsKeyRef.current !== fitKey) {
      const bounds = L.latLngBounds([
        ...primary.map(s => [s.lat, s.lng] as [number, number]),
        ...(positionRef.current ? [[positionRef.current.lat, positionRef.current.lng] as [number, number]] : []),
      ]);
      if (bounds.isValid()) map.fitBounds(bounds, { padding: [44, 44], maxZoom: 15 });
      fittedStopsKeyRef.current = fitKey;
    } else if (!primary.length && positionRef.current) {
      map.setView([positionRef.current.lat, positionRef.current.lng], 15);
    }
  }, [leafletEnabled, ready, stopsKey, routesKey]);

  // Live bus marker: updated in place on each GPS ping.
  useEffect(() => {
    if (!leafletEnabled || !ready) return;
    const L = LRef.current;
    const layer = busLayerRef.current;
    if (!L || !layer) return;
    if (!position) {
      if (markerRef.current) { layer.removeLayer(markerRef.current); markerRef.current = null; }
      if (devCircleRef.current) { layer.removeLayer(devCircleRef.current); devCircleRef.current = null; }
      return;
    }
    const latlng: [number, number] = [position.lat, position.lng];
    if (anomaly) {
      if (!devCircleRef.current) {
        devCircleRef.current = L.circle(latlng, { radius: 200, color: '#f43f5e', weight: 1.5, fillColor: '#f43f5e', fillOpacity: 0.12 }).addTo(layer);
      } else {
        devCircleRef.current.setLatLng(latlng);
      }
    } else if (devCircleRef.current) {
      layer.removeLayer(devCircleRef.current);
      devCircleRef.current = null;
    }
    const icon = L.divIcon({
      className: 'sr-div-icon',
      html: busIconHtml(anomaly),
      iconSize: [22, 22],
      iconAnchor: [11, 11],
      popupAnchor: [0, -14],
    });
    const popupText = anomaly ? 'Live bus — off the planned route' : 'Live bus position';
    if (!markerRef.current) {
      const marker = L.marker(latlng, { icon, title: popupText, zIndexOffset: 1000, keyboard: false });
      marker.bindPopup(popupText);
      marker.addTo(layer);
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng(latlng);
      markerRef.current.setIcon(icon);
      markerRef.current.setPopupContent(popupText);
    }
  }, [leafletEnabled, ready, position, anomaly]);

  return (
    <div className={cx('space-y-2', className)}>
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-inner dark:border-white/10 dark:bg-navy-950">
        {!hasContent ? (
          <div style={{ height }} className="flex flex-col items-center justify-center gap-2 px-6 text-center">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-slate-400 shadow-sm dark:bg-white/[0.06]"><MapPin size={20} /></span>
            <p className="font-display text-sm font-bold text-navy-900 dark:text-white">{emptyTitle}</p>
            <p className="max-w-xs text-xs text-slate-500 dark:text-slate-400">{emptyText}</p>
          </div>
        ) : useGoogle ? (
          <GoogleMapView
            stops={stops} routes={routes} position={position} anomaly={anomaly} height={height}
            onError={() => setGoogleFailed(true)}
          />
        ) : (
          <div ref={host} style={{ height }} className="z-0 w-full" role="application" aria-label="Interactive bus tracking map" />
        )}

        {hasContent && (
          <>
            <div className="pointer-events-none absolute left-3 top-3 z-[500] flex flex-wrap items-center gap-1.5">
              {position ? (
                <span className={cx(
                  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm ring-1 ring-inset backdrop-blur',
                  anomaly
                    ? 'bg-rose-50/95 text-rose-700 ring-rose-600/20 dark:bg-rose-950/90 dark:text-rose-200 dark:ring-rose-400/30'
                    : 'bg-emerald-50/95 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/90 dark:text-emerald-200 dark:ring-emerald-400/30',
                )}>
                  <span className={cx('h-1.5 w-1.5 animate-pulse rounded-full', anomaly ? 'bg-rose-500' : 'bg-emerald-500')} />
                  {anomaly ? 'Off route' : 'Live GPS'}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-slate-600 shadow-sm ring-1 ring-inset ring-slate-900/10 backdrop-blur dark:bg-navy-900/90 dark:text-slate-300 dark:ring-white/10">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" /> Awaiting GPS
                </span>
              )}
              <span className="rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-slate-600 shadow-sm ring-1 ring-inset ring-slate-900/10 backdrop-blur dark:bg-navy-900/85 dark:text-slate-300 dark:ring-white/10">
                {useGoogle ? 'Google Maps' : 'OpenStreetMap'}
              </span>
            </div>
            {updatedAt && (
              <span title={dateTime(updatedAt)}
                className="pointer-events-none absolute right-3 top-3 z-[500] rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-slate-600 shadow-sm ring-1 ring-inset ring-slate-900/10 backdrop-blur dark:bg-navy-900/85 dark:text-slate-300 dark:ring-white/10">
                Updated {relativeTime(updatedAt)}
              </span>
            )}
            {leafletError && !useGoogle && (
              <div className="absolute inset-0 z-[400] grid place-items-center bg-slate-100/80 p-4 text-center text-xs text-slate-500 dark:bg-navy-950/80">
                {leafletError}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* ------------------------- Optional Google Maps view ---------------------- */

function GoogleMapView({ stops, routes, position, anomaly, height, onError }: {
  stops: RouteStop[]; routes: MapRoute[]; position: Point | null; anomaly: boolean; height: number; onError: () => void;
}) {
  const host = useRef<HTMLDivElement | null>(null);
  const stopsKey = stops.map(s => `${s.id}:${s.lat}:${s.lng}`).join('|');
  const routesKey = routes.map(r => `${r.id}:${r.stops.map(s => `${s.lat},${s.lng}`).join(';')}`).join('|');

  useEffect(() => {
    let cancelled = false;
    let map: any = null;
    (async () => {
      try {
        await loadGoogleMaps(config.googleMapsKey);
        if (cancelled || !host.current || !window.google?.maps) return;
        const g = window.google.maps;
        const dark = document.documentElement.classList.contains('dark');
        map = new g.Map(host.current, {
          center: stops[0] ? { lat: stops[0].lat, lng: stops[0].lng } : position,
          zoom: 13,
          mapTypeControl: false,
          streetViewControl: false,
          styles: dark ? [
            { elementType: 'geometry', stylers: [{ color: '#0f1d3d' }] },
            { elementType: 'labels.text.fill', stylers: [{ color: '#cbd5e1' }] },
            { elementType: 'labels.text.stroke', stylers: [{ color: '#0f1d3d' }] },
            { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#233660' }] },
            { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0a1730' }] },
          ] : undefined,
        });
        const bounds = new g.LatLngBounds();
        routes.forEach(r => {
          if (r.stops.length < 2) return;
          new g.Polyline({
            path: r.stops.map(s => ({ lat: s.lat, lng: s.lng })), map,
            strokeColor: '#94a3b8', strokeOpacity: 0.5, strokeWeight: 3,
          });
        });
        if (stops.length > 1) {
          new g.Polyline({
            path: stops.map(s => ({ lat: s.lat, lng: s.lng })), map,
            strokeColor: '#2563eb', strokeWeight: 5, strokeOpacity: 0.95,
          });
        }
        stops.forEach((s, i) => {
          const pos = { lat: s.lat, lng: s.lng };
          bounds.extend(pos);
          const marker = new g.Marker({
            position: pos, map, title: s.name, label: String(i + 1),
            icon: { path: g.SymbolPath.CIRCLE, scale: 9, fillColor: '#2563eb', fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 3 },
          });
          const info = new g.InfoWindow({ content: '' });
          marker.addListener('click', () => {
            info.setContent(document.createTextNode(`${i + 1}. ${s.name}`));
            info.open({ map, anchor: marker });
          });
        });
        if (position) {
          const pos = { lat: position.lat, lng: position.lng };
          bounds.extend(pos);
          new g.Marker({
            position: pos, map, title: anomaly ? 'Live bus — off the planned route' : 'Live bus position',
            icon: { path: g.SymbolPath.CIRCLE, scale: 8, fillColor: anomaly ? '#f43f5e' : '#0ea5e9', fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 3 },
            zIndex: 999,
          });
        }
        if (!bounds.isEmpty()) map.fitBounds(bounds, 48);
      } catch {
        if (!cancelled) onError();
      }
    })();
    return () => { cancelled = true; if (map && window.google?.maps?.event) window.google.maps.event.clearInstanceListeners(map); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopsKey, routesKey, position?.lat, position?.lng, anomaly]);

  return <div ref={host} style={{ height }} className="z-0 w-full" aria-label="Interactive bus tracking map" />;
}
