import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { PickupRequest, RequestStatus } from '../types/models';

const STATUS_PIN_COLOR: Record<RequestStatus, string> = {
  Submitted: '#64748b',
  Approved: '#0284c7',
  Scheduled: '#0d9488',
  Assigned: '#4f46e5',
  'In Progress': '#d97706',
  Completed: '#16a34a',
  Rejected: '#dc2626',
  Unsuccessful: '#ea580c',
};

function createPinIcon(color: string, large = false): L.DivIcon {
  const size = large ? 32 : 24;
  return L.divIcon({
    className: 'custom-leaflet-pin',
    html: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="filter: drop-shadow(0 2px 4px rgba(15,23,42,0.3));">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
      <circle cx="12" cy="10" r="3.2" fill="#ffffff"></circle>
    </svg>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 4],
  });
}

interface PickerMapProps {
  mode: 'picker';
  latitude: number;
  longitude: number;
  onChangeLocation: (lat: number, lng: number) => void;
  heightClass?: string;
}

interface MarkersMapProps {
  mode: 'markers';
  requests: PickupRequest[];
  onSelectRequest?: (request: PickupRequest) => void;
  heightClass?: string;
}

export type LeafletMapProps = PickerMapProps | MarkersMapProps;

export function LeafletMap(props: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const heightClass = props.heightClass || 'h-[340px]';

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      props.mode === 'picker'
        ? [props.latitude || 12.9249, props.longitude || 80.1]
        : [12.88, 80.06];

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: props.mode === 'picker' ? 13 : 10,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;
    layerGroupRef.current = L.layerGroup().addTo(map);

    if (props.mode === 'picker') {
      const marker = L.marker(initialCenter, {
        draggable: true,
        icon: createPinIcon('#15803d', true),
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        props.onChangeLocation(Number(pos.lat.toFixed(5)), Number(pos.lng.toFixed(5)));
      });

      map.on('click', (e: L.LeafletMouseEvent) => {
        marker.setLatLng(e.latlng);
        props.onChangeLocation(
          Number(e.latlng.lat.toFixed(5)),
          Number(e.latlng.lng.toFixed(5))
        );
      });

      markerRef.current = marker;
    }

    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 180);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync picker coordinates when user picks a locality preset or types coords
  useEffect(() => {
    if (props.mode !== 'picker' || !mapRef.current || !markerRef.current) return;
    const lat = props.latitude;
    const lng = props.longitude;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const current = markerRef.current.getLatLng();
    if (Math.abs(current.lat - lat) > 0.0001 || Math.abs(current.lng - lng) > 0.0001) {
      markerRef.current.setLatLng([lat, lng]);
      mapRef.current.setView([lat, lng], Math.max(mapRef.current.getZoom(), 12), {
        animate: true,
      });
    }
  }, [props]);

  // Sync markers in multi-marker mode
  useEffect(() => {
    if (props.mode !== 'markers' || !mapRef.current || !layerGroupRef.current) return;

    const group = layerGroupRef.current;
    group.clearLayers();

    const valid = props.requests.filter(
      (r) => Number.isFinite(r.latitude) && Number.isFinite(r.longitude)
    );

    const bounds: L.LatLngExpression[] = [];

    for (const req of valid) {
      const color = STATUS_PIN_COLOR[req.status] || '#16a34a';
      const marker = L.marker([req.latitude, req.longitude], {
        icon: createPinIcon(color, false),
      });

      // Build popup safely using DOM nodes (no HTML injection)
      const popupEl = document.createElement('div');
      popupEl.style.minWidth = '195px';
      popupEl.style.fontFamily = '"DM Sans", sans-serif';

      const title = document.createElement('div');
      title.style.fontWeight = '700';
      title.style.fontSize = '13px';
      title.style.color = '#0f172a';
      title.textContent = `${req.trackingCode} · ${req.status}`;
      popupEl.appendChild(title);

      const meta = document.createElement('div');
      meta.style.fontSize = '12px';
      meta.style.color = '#334155';
      meta.style.marginTop = '4px';
      meta.textContent = `${req.categoryName} · ${req.wasteQuantity} kg · ${req.areaType}`;
      popupEl.appendChild(meta);

      const addr = document.createElement('div');
      addr.style.fontSize = '11px';
      addr.style.color = '#64748b';
      addr.style.marginTop = '4px';
      addr.textContent = `${req.locality}: ${req.pickupAddress}`;
      popupEl.appendChild(addr);

      if (props.onSelectRequest) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'View Request Details';
        btn.style.marginTop = '8px';
        btn.style.padding = '4px 10px';
        btn.style.background = '#15803d';
        btn.style.color = '#ffffff';
        btn.style.borderRadius = '6px';
        btn.style.fontSize = '11px';
        btn.style.fontWeight = '600';
        btn.style.cursor = 'pointer';
        btn.style.border = 'none';
        btn.onclick = () => props.onSelectRequest?.(req);
        popupEl.appendChild(btn);
      }

      marker.bindPopup(popupEl);
      marker.addTo(group);
      bounds.push([req.latitude, req.longitude]);
    }

    if (bounds.length > 0) {
      mapRef.current.fitBounds(L.latLngBounds(bounds), { padding: [36, 36], maxZoom: 13 });
    }
  }, [props]);

  return (
    <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      {props.mode === 'picker' && (
        <div className="absolute bottom-2.5 left-2.5 z-[400] bg-white/95 backdrop-blur-sm border border-slate-200 rounded-md px-2.5 py-1 text-[11px] font-mono tabular-nums text-slate-700 shadow-sm">
          {props.latitude.toFixed(5)}, {props.longitude.toFixed(5)}
        </div>
      )}
    </div>
  );
}
