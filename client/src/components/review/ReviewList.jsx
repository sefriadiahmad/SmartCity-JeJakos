import { FiStar, FiMessageSquare } from 'react-icons/fi';

const formatDate = (value) =>
  new Date(value).toLocaleDateString('id-ID', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

export default function ReviewList({ reviews = [], summary = { avg_rating: 0, total_reviews: 0 } }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)] sm:text-2xl">
            Ulasan Penghuni Nyata
          </h2>
          <p className="mt-0.5 text-xs text-[var(--jk-muted)]">
            Hanya penghuni dengan riwayat sewa aktif di JeJakos yang dapat menulis ulasan.
          </p>
        </div>

        {summary.total_reviews > 0 && (
          <div className="jk-tabular inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--jk-warn-fill)]/35 bg-[var(--jk-warn-bg)] px-3 py-1.5 text-xs font-bold text-[var(--jk-warn-text)]">
            <FiStar className="h-4 w-4 fill-current" aria-hidden="true" />
            <span className="text-sm font-extrabold">{summary.avg_rating}</span>
            <span className="font-medium">/ 5.0 ({summary.total_reviews} ulasan)</span>
          </div>
        )}
      </div>

      {reviews.length > 0 ? (
        <ul className="divide-y divide-[var(--jk-cream-300)]">
          {reviews.map((review) => (
            <li key={review.id} className="space-y-2.5 py-5 first:pt-1 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--jk-sage-200)] bg-[var(--jk-sage-100)] text-xs font-bold text-[var(--jk-sage-700)]"
                  >
                    {(review.user_name || 'P')[0].toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[var(--jk-ink)]">
                      {review.user_name || 'Penyewa Terverifikasi'}
                    </p>
                    <p className="text-xs text-[var(--jk-muted)]">
                      {formatDate(review.created_at)}
                    </p>
                  </div>
                </div>

                <div
                  className="flex items-center gap-0.5"
                  aria-label={`Rating ${review.rating} dari 5 bintang`}
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <FiStar
                      key={star}
                      className={`h-4 w-4 ${
                        star <= review.rating
                          ? 'fill-[var(--jk-warn-fill)] text-[var(--jk-warn-fill)]'
                          : 'text-[var(--jk-cream-300)]'
                      }`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
              </div>

              {review.content && (
                <p className="max-w-[68ch] pl-12 text-sm leading-relaxed text-[var(--jk-ink-body)]">
                  {review.content}
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="space-y-2 rounded-[14px] border border-dashed border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] px-6 py-8 text-center">
          <FiMessageSquare
            className="mx-auto h-7 w-7 text-[var(--jk-sage-600)]"
            aria-hidden="true"
          />
          <p className="text-sm font-bold text-[var(--jk-ink)]">
            Belum ada ulasan untuk kos ini
          </p>
          <p className="mx-auto max-w-sm text-xs leading-relaxed text-[var(--jk-muted)]">
            Jadilah penghuni pertama yang membagikan pengalaman tinggal setelah masa sewa Anda aktif.
          </p>
        </div>
      )}
    </div>
  );
}
