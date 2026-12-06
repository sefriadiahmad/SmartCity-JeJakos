import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiCamera, FiMapPin, FiStar } from 'react-icons/fi';
import { formatCurrency } from '../../utils/formatCurrency';
import { getPhotoUrl } from '../../utils/imageUrl';

const TYPE_STYLES = {
  putra: 'bg-[var(--jk-sage-600)] text-white',
  putri: 'bg-[var(--jk-wood-500)] text-white',
  campur: 'bg-[var(--jk-ink)] text-white',
};

function formatDistance(kos) {
  if (kos.distance_meters !== undefined && kos.distance_meters !== null) {
    if (kos.distance_meters < 100) return '< 100 m';
    if (kos.distance_meters < 1000) return `${Math.round(kos.distance_meters)} m`;
    return `${(kos.distance_meters / 1000).toFixed(1)} km`;
  }
  if (kos.distance_km !== undefined && kos.distance_km !== null) {
    if (Number(kos.distance_km) < 0.1) return '< 100 m';
    return `${kos.distance_km} km`;
  }
  return null;
}

function SafeKosPhoto({ src, alt, width, height, priority = false, className = '', compact = false }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (!showImage) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[var(--jk-sage-100)] px-3 text-center text-[var(--jk-muted)]">
        <FiCamera className={compact ? 'mb-1 h-4 w-4' : 'mb-1.5 h-6 w-6'} aria-hidden="true" />
        <span className={compact ? 'text-[11px] font-semibold' : 'text-xs font-semibold'}>
          Foto belum tersedia
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      fetchPriority={priority ? 'high' : undefined}
      loading={priority ? 'eager' : 'lazy'}
      onError={() => setFailedSrc(src)}
      className={className}
    />
  );
}

export default function KosCard({
  kos,
  variant = 'grid',
  onHover,
  onLeave,
  className = '',
  priority = false,
  indexLabel = null,
}) {
  if (!kos) return null;

  const photoSrc = getPhotoUrl(kos.primary_photo || kos.photos?.[0]?.photo_url);
  const photoCount = kos.photos?.length || (photoSrc ? 1 : 0);
  const distanceText = formatDistance(kos);
  const typeClass = TYPE_STYLES[kos.type] || 'bg-[var(--jk-ink)] text-white';

  const hasRoomInfo = kos.available_rooms !== undefined && kos.total_rooms !== undefined;
  const isAvailable = hasRoomInfo && kos.available_rooms > 0;

  // Compact horizontal card variant for balanced 1+3 Featured Spread on HomePage
  if (variant === 'compact') {
    return (
      <article
        data-flip-id={`kos-card-${kos.id}`}
        onMouseEnter={() => onHover?.(kos)}
        onMouseLeave={() => onLeave?.()}
        className={`group flex h-full items-stretch gap-3.5 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] p-3.5 transition-all hover:border-[var(--jk-sage-border)] hover:shadow-[var(--jk-shadow-lift)] ${className}`}
      >
        {indexLabel && (
          <span
            aria-hidden="true"
            className="jk-tabular hidden w-7 shrink-0 pt-1 text-xs font-extrabold text-[var(--jk-wood-500)] sm:block"
          >
            {indexLabel}
          </span>
        )}

        <Link
          to={`/kos/${kos.id}`}
          className="relative aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-[10px] bg-[var(--jk-sage-100)] sm:aspect-auto sm:w-40"
        >
          <SafeKosPhoto
            src={photoSrc}
            alt={kos.name}
            width={320}
            height={240}
            compact
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />

          <span
            className={`absolute left-1.5 top-1.5 rounded-[6px] px-2 py-0.5 text-[10px] font-bold capitalize ${typeClass}`}
          >
            {kos.type || 'Kos'}
          </span>
        </Link>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-[var(--jk-muted)]">
              <span className="truncate font-semibold">{kos.district || 'Kota Jambi'}</span>
              {kos.avg_rating > 0 ? (
                <span className="jk-tabular inline-flex shrink-0 items-center gap-1 rounded-[6px] bg-[var(--jk-warn-bg)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--jk-warn-text)]">
                  <FiStar className="h-3 w-3 fill-current" aria-hidden="true" />
                  <span>{kos.avg_rating}</span>
                </span>
              ) : (
                <span className="shrink-0 rounded-[6px] bg-[var(--jk-sage-50)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--jk-sage-700)]">
                  Baru
                </span>
              )}
            </div>

            <Link to={`/kos/${kos.id}`} className="mt-1 block">
              <h3 className="line-clamp-1 text-base font-bold text-[var(--jk-ink)] transition-colors group-hover:text-[var(--jk-wood-500)]">
                {kos.name}
              </h3>
            </Link>

            <p className="mt-0.5 line-clamp-1 text-xs text-[var(--jk-muted)]">{kos.address}</p>

            {kos.facilities && kos.facilities.length > 0 && (
              <div className="mt-2 hidden items-center gap-1 overflow-hidden sm:flex">
                {kos.facilities.slice(0, 2).map((f) => (
                  <span
                    key={f.id || f.name}
                    className="truncate rounded-[6px] bg-[var(--jk-sage-50)] px-2 py-0.5 text-[11px] font-medium text-[var(--jk-ink-body)]"
                  >
                    {f.name}
                  </span>
                ))}
                {kos.facilities.length > 2 && (
                  <span className="shrink-0 rounded-[6px] bg-[var(--jk-cream-100)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--jk-muted)]">
                    +{kos.facilities.length - 2}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-end justify-between gap-2 border-t border-[var(--jk-cream-300)] pt-2">
            <div className="jk-tabular">
              <span className="text-sm font-extrabold text-[var(--jk-wood-500)] sm:text-base">
                {kos.min_price > 0 ? formatCurrency(kos.min_price) : '-'}
              </span>
              <span className="ml-1 text-[11px] font-medium text-[var(--jk-muted)]">/bulan</span>
            </div>

            {hasRoomInfo && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  isAvailable
                    ? 'bg-[var(--jk-success-bg)] text-[var(--jk-success-text)]'
                    : 'bg-[var(--jk-cream-200)] text-[var(--jk-muted)]'
                }`}
              >
                {isAvailable ? `Sisa ${kos.available_rooms} kamar` : 'Kamar penuh'}
              </span>
            )}
          </div>
        </div>
      </article>
    );
  }

  // Lead spotlight variant for asymmetric Featured Spread on HomePage
  if (variant === 'lead') {
    return (
      <article
        data-flip-id={`kos-card-${kos.id}`}
        onMouseEnter={() => onHover?.(kos)}
        onMouseLeave={() => onLeave?.()}
        className={`group flex h-full flex-col justify-between overflow-hidden rounded-[18px] border border-[var(--jk-wood-400)]/70 bg-[var(--jk-cream-50)] shadow-[var(--jk-shadow-lift)] transition-all hover:border-[var(--jk-wood-500)] ${className}`}
      >
        <div>
          <Link
            to={`/kos/${kos.id}`}
            className="relative block aspect-[16/10] w-full overflow-hidden bg-[var(--jk-sage-100)]"
          >
            <SafeKosPhoto
              src={photoSrc}
              alt={kos.name}
              width={800}
              height={500}
              priority={priority}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />

            <span
              className={`absolute left-3.5 top-3.5 rounded-[8px] px-2.5 py-1 text-xs font-bold capitalize ${typeClass}`}
            >
              Kos {kos.type || 'Umum'}
            </span>

            {photoCount > 1 && (
              <span className="jk-tabular absolute bottom-3.5 right-3.5 inline-flex items-center gap-1 rounded-[8px] bg-[var(--jk-sage-900)]/90 px-2.5 py-1 text-xs font-semibold text-[var(--jk-cream-50)]">
                <FiCamera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{photoCount} foto</span>
              </span>
            )}
          </Link>

          <div className="space-y-3 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 text-xs text-[var(--jk-muted)]">
              <span className="font-semibold">{kos.district || 'Kota Jambi'}</span>
              {kos.avg_rating > 0 ? (
                <span className="jk-tabular inline-flex items-center gap-1 rounded-[8px] bg-[var(--jk-warn-bg)] px-2 py-0.5 font-bold text-[var(--jk-warn-text)]">
                  <FiStar className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>{kos.avg_rating}</span>
                  {kos.total_reviews > 0 && (
                    <span className="font-medium">({kos.total_reviews})</span>
                  )}
                </span>
              ) : (
                <span className="rounded-[8px] bg-[var(--jk-sage-100)] px-2 py-0.5 font-semibold text-[var(--jk-sage-700)]">
                  Listing Baru
                </span>
              )}
            </div>

            <div>
              <Link to={`/kos/${kos.id}`}>
                <h3 className="jk-display text-2xl font-semibold leading-snug text-[var(--jk-ink)] transition-colors group-hover:text-[var(--jk-wood-500)]">
                  {kos.name}
                </h3>
              </Link>
              <p className="mt-1.5 flex items-start gap-1.5 text-sm text-[var(--jk-muted)]">
                <FiMapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--jk-wood-500)]"
                  aria-hidden="true"
                />
                <span className="line-clamp-2">{kos.address}</span>
              </p>
            </div>

            {kos.facilities && kos.facilities.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {kos.facilities.slice(0, 4).map((f) => (
                  <span
                    key={f.id || f.name}
                    className="rounded-[8px] bg-[var(--jk-sage-50)] px-2.5 py-1 text-xs font-medium text-[var(--jk-ink-body)]"
                  >
                    {f.name}
                  </span>
                ))}
                {kos.facilities.length > 4 && (
                  <span className="rounded-[8px] bg-[var(--jk-cream-100)] px-2 py-1 text-xs font-semibold text-[var(--jk-muted)]">
                    +{kos.facilities.length - 4} lainnya
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)]/60 px-5 py-4 sm:px-6">
          <div>
            <span className="block text-xs font-medium text-[var(--jk-muted)]">Mulai dari</span>
            <div className="jk-tabular flex items-baseline gap-1">
              <span className="text-xl font-extrabold text-[var(--jk-wood-500)] sm:text-2xl">
                {kos.min_price > 0 ? formatCurrency(kos.min_price) : '-'}
              </span>
              <span className="text-xs font-medium text-[var(--jk-muted)]">/bulan</span>
            </div>
          </div>

          <Link to={`/kos/${kos.id}`} className="jk-btn-primary text-sm">
            Lihat Kamar
          </Link>
        </div>
      </article>
    );
  }

  // Standard grid and editorial/horizontal variants (uniform height via h-full & single-line chips)
  const isHorizontal = variant === 'horizontal' || variant === 'editorial';

  return (
    <article
      data-flip-id={`kos-card-${kos.id}`}
      onMouseEnter={() => onHover?.(kos)}
      onMouseLeave={() => onLeave?.()}
      className={`jk-card jk-card-interactive group flex h-full overflow-hidden ${
        isHorizontal ? 'flex-col sm:flex-row' : 'flex-col justify-between'
      } ${className}`}
    >
      <div className={`flex flex-1 ${isHorizontal ? 'flex-col sm:flex-row' : 'flex-col'}`}>
        <Link
          to={`/kos/${kos.id}`}
          className={`relative block shrink-0 overflow-hidden bg-[var(--jk-sage-100)] ${
            isHorizontal
              ? 'aspect-[16/10] w-full sm:aspect-auto sm:w-52 lg:w-56'
              : 'aspect-[16/10] w-full'
          }`}
        >
          <SafeKosPhoto
            src={photoSrc}
            alt={kos.name}
            width={640}
            height={400}
            priority={priority}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />

          <span
            className={`absolute left-2.5 top-2.5 rounded-[7px] px-2 py-0.5 text-[11px] font-bold capitalize ${typeClass}`}
          >
            {kos.type || 'Kos'}
          </span>

          {photoCount > 1 && (
            <span className="jk-tabular absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-[7px] bg-[var(--jk-sage-900)]/90 px-2 py-0.5 text-[11px] font-semibold text-[var(--jk-cream-50)]">
              <FiCamera className="h-3 w-3" aria-hidden="true" />
              <span>{photoCount}</span>
            </span>
          )}

          {distanceText && (
            <span className="jk-tabular absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-[7px] border border-[var(--jk-sage-border)] bg-[var(--jk-cream-50)] px-2 py-0.5 text-[11px] font-bold text-[var(--jk-sage-700)]">
              <FiMapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{distanceText}</span>
            </span>
          )}
        </Link>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 p-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs text-[var(--jk-muted)]">
              <span className="truncate font-semibold">{kos.district || 'Kota Jambi'}</span>

              <div className="shrink-0">
                {kos.avg_rating > 0 ? (
                  <div className="jk-tabular inline-flex items-center gap-1 rounded-[6px] bg-[var(--jk-warn-bg)] px-1.5 py-0.5 font-bold text-[var(--jk-warn-text)]">
                    <FiStar className="h-3 w-3 shrink-0 fill-current" aria-hidden="true" />
                    <span>{kos.avg_rating}</span>
                    {kos.total_reviews > 0 && (
                      <span className="text-[11px] font-medium">({kos.total_reviews})</span>
                    )}
                  </div>
                ) : (
                  <span className="rounded-[6px] bg-[var(--jk-sage-50)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--jk-sage-700)]">
                    Baru
                  </span>
                )}
              </div>
            </div>

            <Link to={`/kos/${kos.id}`} className="block">
              <h3 className="line-clamp-1 text-base font-bold text-[var(--jk-ink)] transition-colors group-hover:text-[var(--jk-wood-500)]">
                {kos.name}
              </h3>
            </Link>

            <p className="line-clamp-1 text-xs leading-relaxed text-[var(--jk-muted)]">
              {kos.address}
            </p>

            {/* Fixed single-line facility strip so grid cards maintain uniform heights */}
            {kos.facilities && kos.facilities.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-hidden pt-1">
                {kos.facilities.slice(0, 2).map((f) => (
                  <span
                    key={f.id || f.name}
                    className="truncate rounded-[6px] bg-[var(--jk-sage-50)] px-2 py-0.5 text-[11px] font-medium text-[var(--jk-ink-body)]"
                  >
                    {f.name}
                  </span>
                ))}
                {kos.facilities.length > 2 && (
                  <span className="shrink-0 rounded-[6px] bg-[var(--jk-cream-100)] px-2 py-0.5 text-[11px] font-semibold text-[var(--jk-muted)]">
                    +{kos.facilities.length - 2}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-end justify-between gap-2 border-t border-[var(--jk-cream-300)] pt-3">
            <div>
              <span className="block text-[11px] font-medium text-[var(--jk-muted)]">
                Mulai dari
              </span>
              <div className="jk-tabular flex items-baseline gap-1">
                <span className="text-base font-extrabold text-[var(--jk-wood-500)] sm:text-lg">
                  {kos.min_price > 0 ? formatCurrency(kos.min_price) : '-'}
                </span>
                <span className="text-[11px] font-medium text-[var(--jk-muted)]">/bulan</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {hasRoomInfo && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    isAvailable
                      ? 'bg-[var(--jk-success-bg)] text-[var(--jk-success-text)]'
                      : 'bg-[var(--jk-cream-200)] text-[var(--jk-muted)]'
                  }`}
                >
                  {isAvailable ? `Sisa ${kos.available_rooms} kamar` : 'Penuh'}
                </span>
              )}

              {isHorizontal && (
                <Link
                  to={`/kos/${kos.id}`}
                  className="inline-flex min-h-10 items-center justify-center rounded-[10px] bg-[var(--jk-wood-500)] px-3.5 py-2 text-xs font-bold text-white hover:bg-[var(--jk-wood-600)]"
                >
                  Detail
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {!isHorizontal && (
        <div className="px-4 pb-4 pt-0">
          <Link
            to={`/kos/${kos.id}`}
            className="flex min-h-11 w-full items-center justify-center rounded-[10px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-50)] text-xs font-bold text-[var(--jk-ink)] transition-colors hover:border-[var(--jk-wood-500)] hover:bg-[var(--jk-wood-500)] hover:text-white"
          >
            Lihat Detail
          </Link>
        </div>
      )}
    </article>
  );
}
