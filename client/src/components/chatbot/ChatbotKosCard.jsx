import { Link } from 'react-router-dom';
import { FiHome, FiMapPin, FiStar, FiMessageSquare } from 'react-icons/fi';
import { formatCurrency } from '../../utils/formatCurrency';
import { getPhotoUrl } from '../../utils/imageUrl';

export default function ChatbotKosCard({ kos, onAskAbout }) {
  if (!kos) return null;

  const photoSrc = getPhotoUrl(kos.thumbnail || kos.photos?.[0]?.photo_url);

  const typeBadgeStyles = {
    putra: 'bg-[var(--jk-badge-putra)] text-white',
    putri: 'bg-[var(--jk-badge-putri)] text-white',
    campur: 'bg-[var(--jk-badge-campur)] text-white',
  };

  let distanceLabel = null;
  if (kos.distance_meters !== undefined && kos.distance_meters !== null) {
    if (kos.distance_meters < 1000) {
      distanceLabel = `${Math.round(kos.distance_meters)} m`;
    } else {
      distanceLabel = `${(kos.distance_meters / 1000).toFixed(1)} km`;
    }
  }

  const hasAvailableRooms = kos.available_rooms !== undefined && kos.available_rooms > 0;
  const isSoldOut =
    kos.available_rooms !== undefined && kos.available_rooms === 0 && kos.total_rooms > 0;

  const facilityList = (kos.facilities || [])
    .map((f) => (typeof f === 'string' ? f : f.name))
    .filter(Boolean);
  const visibleFacilities = facilityList.slice(0, 3);
  const remainingCount = facilityList.length - visibleFacilities.length;

  return (
    <article className="flex flex-col gap-2.5 rounded-[14px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] p-3 text-[var(--jk-ink)] transition-colors hover:border-[var(--jk-sage-border)]">
      <div className="flex items-start gap-3">
        <Link
          to={`/kos/${kos.id}`}
          className="relative block h-20 w-20 shrink-0 overflow-hidden rounded-[10px] bg-[var(--jk-sage-50)]"
          title={`Buka detail ${kos.name}`}
        >
          {photoSrc ? (
            <img
              src={photoSrc}
              alt={kos.name}
              width={80}
              height={80}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[var(--jk-muted)]">
              <FiHome className="h-5 w-5" aria-hidden="true" />
            </div>
          )}

          <span
            className={`absolute left-1 top-1 rounded-[6px] px-1.5 py-0.5 text-[10px] font-bold capitalize ${
              typeBadgeStyles[kos.type] || 'bg-[var(--jk-ink)] text-white'
            }`}
          >
            {kos.type || 'Kos'}
          </span>
        </Link>

        <div className="flex min-w-0 flex-1 flex-col justify-between self-stretch">
          <div>
            <Link
              to={`/kos/${kos.id}`}
              className="line-clamp-1 text-xs font-bold leading-snug text-[var(--jk-ink)] hover:text-[var(--jk-wood-500)] sm:text-sm"
              title={kos.name}
            >
              {kos.name}
            </Link>

            <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-[var(--jk-muted)]">
              <FiMapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{kos.address}</span>
            </p>
          </div>

          <div className="mt-1 flex items-center justify-between gap-1 border-t border-[var(--jk-cream-300)] pt-1.5">
            <div className="jk-tabular">
              <span className="text-xs font-extrabold text-[var(--jk-wood-500)] sm:text-sm">
                {formatCurrency(kos.min_price)}
              </span>
              <span className="ml-0.5 text-[11px] font-medium text-[var(--jk-muted)]">/bln</span>
            </div>

            <div className="flex items-center gap-1.5 text-[11px]">
              {distanceLabel && (
                <span className="jk-tabular rounded-[6px] bg-[var(--jk-sage-50)] px-1.5 py-0.5 font-semibold text-[var(--jk-sage-700)]">
                  {distanceLabel}
                </span>
              )}
              {kos.avg_rating > 0 && (
                <span className="jk-tabular inline-flex items-center gap-0.5 font-bold text-[var(--jk-warn-text)]">
                  <FiStar className="h-3 w-3 fill-current" aria-hidden="true" />
                  <span>{Number(kos.avg_rating).toFixed(1)}</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {(visibleFacilities.length > 0 || hasAvailableRooms || isSoldOut) && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
          {visibleFacilities.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              {visibleFacilities.map((fac, idx) => (
                <span
                  key={idx}
                  className="rounded-[6px] bg-[var(--jk-sage-50)] px-2 py-0.5 text-[11px] font-medium text-[var(--jk-ink-body)]"
                >
                  {fac}
                </span>
              ))}
              {remainingCount > 0 && (
                <span className="text-[11px] font-medium text-[var(--jk-muted)]">
                  +{remainingCount}
                </span>
              )}
            </div>
          )}

          {hasAvailableRooms && (
            <span className="rounded-full bg-[var(--jk-success-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--jk-success-text)]">
              Sisa {kos.available_rooms} kamar
            </span>
          )}
          {isSoldOut && (
            <span className="rounded-full bg-[var(--jk-danger-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--jk-danger-text)]">
              Kamar Penuh
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 border-t border-[var(--jk-cream-300)] pt-2">
        {onAskAbout ? (
          <button
            type="button"
            onClick={() =>
              onAskAbout(`Ceritakan lebih detail fasilitas dan aturan di ${kos.name}`)
            }
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] px-2.5 py-1.5 text-xs font-bold text-[var(--jk-ink)] hover:bg-[var(--jk-sage-50)]"
            title={`Tanya info lebih lanjut tentang ${kos.name}`}
          >
            <FiMessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Tanya Kos</span>
          </button>
        ) : (
          <span />
        )}

        <Link
          to={`/kos/${kos.id}`}
          className="inline-flex min-h-10 items-center justify-center rounded-[10px] bg-[var(--jk-wood-500)] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[var(--jk-wood-600)]"
        >
          Lihat Kamar
        </Link>
      </div>
    </article>
  );
}
