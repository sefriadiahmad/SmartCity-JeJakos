import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Link } from 'react-router-dom';
import { FiCamera, FiMapPin, FiStar } from 'react-icons/fi';
import { formatCurrency } from '../../utils/formatCurrency';
import { getPhotoUrl } from '../../utils/imageUrl';

const JAMBI_LANDMARKS = [
  {
    id: 'unja',
    name: 'Universitas Jambi (UNJA Mendalo)',
    category: 'Kampus Negeri',
    lat: -1.614,
    lng: 103.52,
  },
  {
    id: 'uin',
    name: 'UIN STS Jambi (Sungai Duren)',
    category: 'Kampus Negeri',
    lat: -1.6065,
    lng: 103.5095,
  },
  {
    id: 'unbari',
    name: 'Universitas Batanghari (UNBARI)',
    category: 'Kampus Swasta',
    lat: -1.6045,
    lng: 103.593,
  },
  {
    id: 'wtc',
    name: 'WTC Batanghari (Pusat Kota)',
    category: 'Pusat Kota',
    lat: -1.592,
    lng: 103.618,
  },
];

const landmarkSvgIcons = {
  unja: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>`,
  uin: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 10h6M9 14h6M9 18h6"></path></svg>`,
  unbari: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>`,
  wtc: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2" ry="2"></rect><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"></path></svg>`,
};

function resolveLowestPrice(kos) {
  if (kos.min_price && Number(kos.min_price) > 0) return Number(kos.min_price);
  if (Array.isArray(kos.rooms) && kos.rooms.length > 0) {
    const prices = kos.rooms.map((r) => Number(r.price)).filter((p) => p > 0);
    if (prices.length > 0) return Math.min(...prices);
  }
  return 0;
}

function formatShortPrice(num) {
  if (!num || num <= 0) return 'Lihat Kos';
  if (num >= 1000000) {
    const jt = (num / 1000000).toFixed(1).replace('.0', '');
    return `Rp ${jt}jt`;
  }
  return `Rp ${Math.round(num / 1000)}rb`;
}

function createCustomPin(kos, isSelected = false) {
  const paletteByType = {
    putra: { bg: '#465E37', ring: 'rgba(70, 94, 55, 0.32)' },
    putri: { bg: '#7E4F29', ring: 'rgba(126, 79, 41, 0.34)' },
    campur: { bg: '#2E2218', ring: 'rgba(46, 34, 24, 0.32)' },
  };

  const base = paletteByType[kos.type] || paletteByType.campur;
  const bg = isSelected ? '#633B1C' : base.bg;
  const ring = isSelected ? 'rgba(126, 79, 41, 0.55)' : base.ring;
  const label = formatShortPrice(resolveLowestPrice(kos));

  const html = `
    <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;transform:${
      isSelected ? 'scale(1.14)' : 'scale(1)'
    };transition:transform 160ms ease;">
      <div style="background:${bg};color:#FBF7F0;border:2px solid #FBF7F0;box-shadow:0 0 0 2px ${ring}, 0 6px 14px rgba(46,34,24,0.22);padding:3px 9px;border-radius:9999px;font-size:11px;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums;line-height:1.2;">
        ${label}
      </div>
      <div style="width:8px;height:8px;margin-top:-4px;transform:rotate(45deg);background:${bg};border-right:2px solid #FBF7F0;border-bottom:2px solid #FBF7F0;"></div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-kos-marker',
    iconSize: [78, 32],
    iconAnchor: [39, 30],
    popupAnchor: [0, -30],
  });
}

function createLandmarkPin(landmark) {
  const iconMarkup = landmarkSvgIcons[landmark.id] || landmarkSvgIcons.unja;
  const html = `
    <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;">
      <div style="width:30px;height:30px;border-radius:9px;background:#1F2D1A;color:#FBF7F0;border:2px solid #FBF7F0;box-shadow:0 6px 14px rgba(31,45,26,0.28);display:flex;align-items:center;justify-content:center;">
        ${iconMarkup}
      </div>
      <div style="width:7px;height:7px;margin-top:-3px;transform:rotate(45deg);background:#1F2D1A;border-right:2px solid #FBF7F0;border-bottom:2px solid #FBF7F0;"></div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-landmark-marker',
    iconSize: [30, 32],
    iconAnchor: [15, 30],
    popupAnchor: [0, -30],
  });
}

function MapBoundsController({ kosList, selectedKos, defaultZoom }) {
  const map = useMap();

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (selectedKos && !isNaN(selectedKos.latitude) && !isNaN(selectedKos.longitude)) {
      map.flyTo([selectedKos.latitude, selectedKos.longitude], 15, {
        duration: prefersReduced ? 0 : 0.65,
      });
      return;
    }

    const validCoords = (kosList || [])
      .filter((k) => !isNaN(k.latitude) && !isNaN(k.longitude))
      .map((k) => [Number(k.latitude), Number(k.longitude)]);

    if (validCoords.length === 1) {
      map.setView(validCoords[0], Math.max(defaultZoom, 15), { animate: !prefersReduced });
    } else if (validCoords.length > 1) {
      const bounds = L.latLngBounds(validCoords);
      map.fitBounds(bounds, {
        padding: [42, 42],
        maxZoom: 14,
        animate: !prefersReduced,
      });
    }
  }, [map, kosList, selectedKos, defaultZoom]);

  return null;
}

export default function KosMap({
  kosList = [],
  selectedKos = null,
  onKosSelect,
  center = [-1.614, 103.52],
  zoom = 13,
  showLandmarks = true,
  showLegend = true,
  className = 'h-[500px]',
}) {
  return (
    <div
      className={`jk-map-warm relative w-full overflow-hidden rounded-[18px] border border-[var(--jk-wood-400)]/65 bg-[var(--jk-sage-50)] ${className}`}
    >
      <MapContainer center={center} zoom={zoom} scrollWheelZoom={true} className="z-0 h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapBoundsController kosList={kosList} selectedKos={selectedKos} defaultZoom={zoom} />

        {/* Campus & city landmark markers */}
        {showLandmarks &&
          JAMBI_LANDMARKS.map((landmark) => (
            <Marker
              key={landmark.id}
              position={[landmark.lat, landmark.lng]}
              icon={createLandmarkPin(landmark)}
              zIndexOffset={-100}
            >
              <Popup className="custom-popup">
                <div className="space-y-1 p-1 text-left">
                  <span className="inline-block rounded-full bg-[var(--jk-sage-100)] px-2 py-0.5 text-[10px] font-bold text-[var(--jk-sage-700)]">
                    {landmark.category}
                  </span>
                  <h4 className="text-xs font-bold text-[var(--jk-ink)]">{landmark.name}</h4>
                  <p className="text-[11px] text-[var(--jk-muted)]">
                    Titik acuan jarak pencarian kos Jambi
                  </p>
                </div>
              </Popup>
            </Marker>
          ))}

        {/* Kos pins */}
        {kosList.map((kos) => {
          if (isNaN(kos.latitude) || isNaN(kos.longitude)) return null;

          const isSelected = selectedKos?.id === kos.id;
          const photoSrc = getPhotoUrl(kos.primary_photo || kos.photos?.[0]?.photo_url);
          const lowestPrice = resolveLowestPrice(kos);

          return (
            <Marker
              key={kos.id}
              position={[kos.latitude, kos.longitude]}
              icon={createCustomPin(kos, isSelected)}
              zIndexOffset={isSelected ? 1000 : 100}
              eventHandlers={{
                click: () => onKosSelect?.(kos),
              }}
            >
              <Popup className="custom-popup">
                <div className="w-56 space-y-2 p-1 text-left">
                  <div className="relative aspect-[16/10] overflow-hidden rounded-[10px] bg-[var(--jk-sage-100)]">
                    {photoSrc ? (
                      <img
                        src={photoSrc}
                        alt={kos.name}
                        width={224}
                        height={140}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center gap-1 text-xs text-[var(--jk-muted)]">
                        <FiCamera className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tanpa Foto</span>
                      </div>
                    )}
                    <span className="absolute left-1.5 top-1.5 rounded-[6px] bg-[var(--jk-sage-900)]/90 px-1.5 py-0.5 text-[10px] font-bold capitalize text-[var(--jk-cream-50)]">
                      {kos.type || 'Kos'}
                    </span>
                  </div>

                  <div>
                    <h4 className="line-clamp-1 text-xs font-bold text-[var(--jk-ink)]">
                      {kos.name}
                    </h4>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--jk-muted)]">
                      <FiMapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {kos.district ? `${kos.district}, ` : ''}
                        {kos.address}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-[var(--jk-cream-300)] pt-1.5 text-xs">
                    <span className="jk-tabular font-extrabold text-[var(--jk-wood-500)]">
                      {lowestPrice > 0 ? formatCurrency(lowestPrice) : '-'}
                      <span className="text-[10px] font-medium text-[var(--jk-muted)]">/bln</span>
                    </span>
                    {kos.avg_rating > 0 && (
                      <span className="jk-tabular inline-flex items-center gap-0.5 text-[11px] font-bold text-[var(--jk-warn-text)]">
                        <FiStar className="h-3 w-3 shrink-0 fill-current" aria-hidden="true" />
                        <span>{kos.avg_rating}</span>
                      </span>
                    )}
                  </div>

                  <Link
                    to={`/kos/${kos.id}`}
                    className="flex min-h-10 w-full items-center justify-center rounded-[10px] bg-[var(--jk-wood-500)] text-xs font-bold !text-white hover:bg-[var(--jk-wood-600)]"
                  >
                    Lihat Detail
                  </Link>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {showLegend && (
        <div
          aria-label="Legenda penanda peta"
          className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-2.5 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)]/95 px-2.5 py-1.5 text-[11px] font-bold text-[var(--jk-ink)] shadow-sm"
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--jk-sage-600)]" aria-hidden="true" />
            Putra
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--jk-wood-500)]" aria-hidden="true" />
            Putri
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--jk-ink)]" aria-hidden="true" />
            Campur
          </span>
        </div>
      )}
    </div>
  );
}
