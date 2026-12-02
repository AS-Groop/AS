// Xarita. Hozircha Leaflet + OpenStreetMap (kalit talab qilmaydi).
// Provayderni (Yandex/2GIS) almashtirish faqat shu faylga tegadi — docs/04, 7-bo'lim.
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export const TASHKENT: [number, number] = [41.3111, 69.2797];
const TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTR = '&copy; OpenStreetMap';

export interface MapPoint { id: string; lat: number; lng: number; label: string; color?: string }

export function MapView({ points, center, me, activeId, onSelect, className }: {
  points: MapPoint[]; center?: [number, number]; me?: [number, number] | null;
  activeId?: string | null; onSelect?: (id: string) => void; className?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const fitted = useRef(false);
  const onSelectRef = useRef(onSelect); onSelectRef.current = onSelect;

  useEffect(() => {
    if (!el.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true }).setView(center ?? me ?? TASHKENT, 13);
    L.tileLayer(TILES, { attribution: ATTR, maxZoom: 19 }).addTo(m);
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    return () => { ro.disconnect(); m.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current, g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    for (const p of points) {
      const icon = L.divIcon({ className: '', html: `<div class="as-pin" data-active="${p.id === activeId}" style="--pin:${p.color ?? '#0e5a47'}">${escapeHtml(p.label)}</div>`, iconSize: [0, 0] });
      L.marker([p.lat, p.lng], { icon, zIndexOffset: p.id === activeId ? 1000 : 0 }).on('click', () => onSelectRef.current?.(p.id)).addTo(g);
    }
    if (me) L.marker(me, { icon: L.divIcon({ className: '', html: '<div class="as-me"></div>', iconSize: [0, 0] }), interactive: false }).addTo(g);
    if (!fitted.current && points.length) {
      fitted.current = true;
      const b = L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number]));
      if (me) b.extend(me);
      m.fitBounds(b.pad(0.2), { maxZoom: 15 });
    }
  }, [points, activeId, me]);

  return <div ref={el} className={className} />;
}

/** Manzilni tanlash: xaritani bosish yoki pinni surish */
export function MapPicker({ value, onChange, className }: { value: [number, number] | null; onChange: (v: [number, number]) => void; className?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const marker = useRef<L.Marker | null>(null);
  const map = useRef<L.Map | null>(null);
  const onChangeRef = useRef(onChange); onChangeRef.current = onChange;

  useEffect(() => {
    if (!el.current) return;
    const m = L.map(el.current, { zoomControl: false }).setView(value ?? TASHKENT, value ? 16 : 12);
    L.tileLayer(TILES, { attribution: ATTR, maxZoom: 19 }).addTo(m);
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    const icon = L.divIcon({ className: '', html: '<div class="as-pin" style="--pin:#b42318">&#9679;</div>', iconSize: [0, 0] });
    const put = (ll: L.LatLng) => {
      if (!marker.current) {
        marker.current = L.marker(ll, { icon, draggable: true }).addTo(m);
        marker.current.on('dragend', () => { const p = marker.current!.getLatLng(); onChangeRef.current([p.lat, p.lng]); });
      } else marker.current.setLatLng(ll);
    };
    if (value) put(L.latLng(value));
    m.on('click', (e) => { put(e.latlng); onChangeRef.current([e.latlng.lat, e.latlng.lng]); });
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    return () => { ro.disconnect(); m.remove(); marker.current = null; map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={el} className={className} />;
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Tashqi navigatorda yo'l ko'rsatish havolasi */
export const routeUrl = (lat: number, lng: number) => `https://yandex.uz/maps/?rtext=~${lat},${lng}&rtt=auto`;
