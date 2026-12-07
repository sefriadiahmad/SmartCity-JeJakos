import { useState, useEffect, useId } from 'react';
import { Link } from 'react-router-dom';
import { FiCheck, FiX, FiSearch, FiStar, FiSlash, FiTrash2 } from 'react-icons/fi';
import api from '../../services/api';
import AnimatedModal from '../../components/common/AnimatedModal';

export default function ReviewsTab() {
  const idPrefix = useId();

  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modFilter, setModFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [confirmAction, setConfirmAction] = useState(null); // { mode: 'moderate' | 'delete', review }

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    window.setTimeout(() => setFeedback({ type: '', message: '' }), 4000);
  };

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '10' });
        if (search.trim()) params.append('search', search.trim());
        if (modFilter !== '') params.append('is_moderated', modFilter);

        const res = await api.get(`/admin/reviews?${params.toString()}`);
        if (active) {
          setReviews(res.data?.data || []);
          setTotalPages(res.data?.totalPages || 1);
          setTotal(res.data?.total || 0);
        }
      } catch (err) {
        if (active) {
          showFeedback('error', err.response?.data?.error || 'Gagal memuat daftar ulasan');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [page, search, modFilter, refreshKey]);

  const handleConfirm = async () => {
    if (!confirmAction) return;
    const { mode, review } = confirmAction;
    setActionLoadingId(review.id);

    try {
      if (mode === 'moderate') {
        const nextMod = !review.is_moderated;
        const res = await api.put(`/admin/reviews/${review.id}/moderate`, {
          is_moderated: nextMod,
        });
        showFeedback('success', res.data?.message || 'Status moderasi ulasan berhasil diperbarui');
      } else {
        const res = await api.delete(`/admin/reviews/${review.id}`);
        showFeedback('success', res.data?.message || 'Ulasan berhasil dihapus');
      }
      setRefreshKey((k) => k + 1);
      setConfirmAction(null);
    } catch (err) {
      showFeedback(
        'error',
        err.response?.data?.error ||
          (mode === 'moderate' ? 'Gagal memperbarui moderasi ulasan' : 'Gagal menghapus ulasan')
      );
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="flex-1 bg-[var(--jk-cream-50)] py-7 sm:py-8">
      <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
        <header>
          <p className="jk-label text-[var(--jk-sage-700)]">Moderasi admin</p>
          <h1 className="jk-display mt-1 text-[clamp(1.6rem,2vw+0.8rem,2.2rem)] font-semibold leading-tight text-[var(--jk-ink)]">
            Moderasi Ulasan Penghuni
          </h1>
          <p className="mt-1 text-sm text-[var(--jk-muted)]">
            Pantau keaslian ulasan pengguna serta sembunyikan atau hapus konten yang melanggar pedoman.
          </p>
        </header>

        {feedback.message && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`flex items-center gap-2 rounded-[14px] border p-4 text-xs font-semibold sm:text-sm ${
              feedback.type === 'success'
                ? 'border-[var(--jk-success-text)]/25 bg-[var(--jk-success-bg)] text-[var(--jk-success-text)]'
                : 'border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)]'
            }`}
          >
            {feedback.type === 'success' ? (
              <FiCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <FiX className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Filter Bar */}
        <div className="jk-card flex flex-col items-stretch justify-between gap-3 p-4 md:flex-row md:items-center">
          <div className="relative flex-1">
            <label htmlFor={`${idPrefix}-search`} className="sr-only">
              Cari teks ulasan, nama penyewa, atau kos
            </label>
            <FiSearch
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--jk-muted)]"
              aria-hidden="true"
            />
            <input
              id={`${idPrefix}-search`}
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari teks ulasan, nama penyewa, atau nama kos..."
              className="min-h-10 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] py-1.5 pl-9 pr-3 text-xs font-medium text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)] sm:text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter status moderasi ulasan"
              value={modFilter}
              onChange={(e) => {
                setModFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-10 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 text-xs font-semibold text-[var(--jk-ink)]"
            >
              <option value="">Semua Status Moderasi</option>
              <option value="false">Normal (Tampil Publik)</option>
              <option value="true">Dimoderasi (Disembunyikan)</option>
            </select>

            {(search || modFilter) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setModFilter('');
                  setPage(1);
                }}
                className="min-h-10 px-2 text-xs font-bold text-[var(--jk-danger-text)] underline-offset-4 hover:underline"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <p className="jk-tabular px-1 text-xs font-semibold text-[var(--jk-muted)]">
          Menampilkan {reviews.length} dari {total} ulasan pengguna
        </p>

        {/* Table + Mobile Reflow Cards */}
        <div className="jk-card overflow-hidden">
          {loading ? (
            <div role="status" className="space-y-3 p-6">
              <span className="sr-only">Memuat daftar ulasan...</span>
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  aria-hidden="true"
                  className="h-16 animate-pulse rounded-[12px] bg-[var(--jk-cream-200)]"
                />
              ))}
            </div>
          ) : reviews.length === 0 ? (
            <div className="py-16 text-center">
              <FiStar className="mx-auto mb-2 h-8 w-8 text-[var(--jk-sage-600)]" aria-hidden="true" />
              <p className="text-sm font-bold text-[var(--jk-ink)]">Tidak ada ulasan ditemukan</p>
              <p className="mt-0.5 text-xs text-[var(--jk-muted)]">
                Belum ada ulasan yang sesuai filter saat ini.
              </p>
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="jk-table-header">
                      <th className="px-4 py-3">Penyewa</th>
                      <th className="px-4 py-3">Properti Kos</th>
                      <th className="px-4 py-3">Rating &amp; Isi Ulasan</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Tanggal</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--jk-cream-300)]">
                    {reviews.map((rv) => (
                      <tr key={rv.id} className="hover:bg-[var(--jk-sage-50)]">
                        <td className="px-4 py-3">
                          <p className="font-bold text-[var(--jk-ink)]">{rv.user_name}</p>
                          <p className="text-[11px] text-[var(--jk-muted)]">{rv.user_email}</p>
                        </td>
                        <td className="px-4 py-3 font-semibold text-[var(--jk-sage-700)]">
                          <Link
                            to={`/kos/${rv.kos_id}`}
                            target="_blank"
                            className="underline-offset-4 hover:text-[var(--jk-ink)] hover:underline"
                          >
                            {rv.kos_name}
                          </Link>
                        </td>
                        <td className="max-w-sm px-4 py-3">
                          <div className="mb-1 flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <FiStar
                                key={s}
                                className={`h-3.5 w-3.5 ${
                                  s <= rv.rating
                                    ? 'fill-[var(--jk-warn-fill)] text-[var(--jk-warn-fill)]'
                                    : 'text-[var(--jk-cream-300)]'
                                }`}
                                aria-hidden="true"
                              />
                            ))}
                            <span className="jk-tabular ml-1 font-bold text-[var(--jk-ink)]">
                              {rv.rating}/5
                            </span>
                          </div>
                          <p className="line-clamp-2 text-[var(--jk-ink-body)]">
                            {rv.content || (
                              <span className="italic text-[var(--jk-muted)]">
                                Tanpa ulasan teks
                              </span>
                            )}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          {rv.is_moderated ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-danger-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-danger-text)]">
                              <FiSlash className="h-3 w-3" aria-hidden="true" />
                              <span>Dimoderasi</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-success-text)]">
                              <FiCheck className="h-3 w-3" aria-hidden="true" />
                              <span>Normal</span>
                            </span>
                          )}
                        </td>
                        <td className="jk-tabular whitespace-nowrap px-4 py-3 text-[var(--jk-muted)]">
                          {rv.created_at
                            ? new Date(rv.created_at).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '-'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={actionLoadingId === rv.id}
                              onClick={() => setConfirmAction({ mode: 'moderate', review: rv })}
                              className={`min-h-10 rounded-[10px] border px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-50 ${
                                rv.is_moderated
                                  ? 'border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] text-[var(--jk-ink)] hover:bg-[var(--jk-sage-200)]'
                                  : 'border-[var(--jk-warn-fill)]/40 bg-[var(--jk-warn-bg)] text-[var(--jk-warn-text)]'
                              }`}
                            >
                              {rv.is_moderated ? 'Buka Moderasi' : 'Sembunyikan'}
                            </button>
                            <button
                              type="button"
                              disabled={actionLoadingId === rv.id}
                              onClick={() => setConfirmAction({ mode: 'delete', review: rv })}
                              className="inline-flex min-h-10 items-center gap-1 rounded-[10px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] px-3 py-1.5 text-xs font-bold text-[var(--jk-danger-text)] disabled:opacity-50"
                            >
                              <FiTrash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="divide-y divide-[var(--jk-cream-300)] md:hidden">
                {reviews.map((rv) => (
                  <div key={rv.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[var(--jk-ink)]">{rv.user_name}</p>
                        <Link
                          to={`/kos/${rv.kos_id}`}
                          target="_blank"
                          className="text-xs font-semibold text-[var(--jk-sage-700)] hover:underline"
                        >
                          {rv.kos_name}
                        </Link>
                      </div>
                      {rv.is_moderated ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-danger-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-danger-text)]">
                          <FiSlash className="h-3 w-3" aria-hidden="true" />
                          <span>Dimoderasi</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-success-text)]">
                          <FiCheck className="h-3 w-3" aria-hidden="true" />
                          <span>Normal</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <FiStar
                          key={s}
                          className={`h-3.5 w-3.5 ${
                            s <= rv.rating
                              ? 'fill-[var(--jk-warn-fill)] text-[var(--jk-warn-fill)]'
                              : 'text-[var(--jk-cream-300)]'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                      <span className="jk-tabular ml-1 text-xs font-bold text-[var(--jk-ink)]">
                        {rv.rating}/5
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-[var(--jk-ink-body)]">
                      {rv.content || 'Tanpa ulasan teks'}
                    </p>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={actionLoadingId === rv.id}
                        onClick={() => setConfirmAction({ mode: 'moderate', review: rv })}
                        className="min-h-10 flex-1 rounded-[10px] border border-[var(--jk-warn-fill)]/40 bg-[var(--jk-warn-bg)] px-3 py-1.5 text-xs font-bold text-[var(--jk-warn-text)]"
                      >
                        {rv.is_moderated ? 'Buka Moderasi' : 'Sembunyikan'}
                      </button>
                      <button
                        type="button"
                        disabled={actionLoadingId === rv.id}
                        onClick={() => setConfirmAction({ mode: 'delete', review: rv })}
                        className="min-h-10 rounded-[10px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] px-3.5 py-1.5 text-xs font-bold text-[var(--jk-danger-text)]"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[var(--jk-cream-300)] px-4 py-3.5 text-xs">
              <span className="jk-tabular font-medium text-[var(--jk-muted)]">
                Halaman {page} dari {totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="jk-btn-outline min-h-10 px-3 py-1.5 text-xs"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="jk-btn-outline min-h-10 px-3 py-1.5 text-xs"
                >
                  Selanjutnya
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Modal */}
      <AnimatedModal
        isOpen={Boolean(confirmAction)}
        onClose={() => {
          if (!actionLoadingId) setConfirmAction(null);
        }}
        title={
          confirmAction?.mode === 'delete'
            ? 'Hapus Ulasan Permanen'
            : confirmAction?.review?.is_moderated
              ? 'Buka Moderasi Ulasan'
              : 'Sembunyikan Ulasan'
        }
        subtitle={confirmAction?.review?.kos_name}
        maxWidthClass="max-w-md"
      >
        {confirmAction && (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-[var(--jk-ink-body)]">
              {confirmAction.mode === 'delete' ? (
                <>
                  Yakin ingin menghapus permanen ulasan dari{' '}
                  <strong className="font-bold text-[var(--jk-ink)]">
                    {confirmAction.review.user_name}
                  </strong>{' '}
                  untuk kos{' '}
                  <strong className="font-bold text-[var(--jk-ink)]">
                    {confirmAction.review.kos_name}
                  </strong>
                  ? Tindakan ini tidak dapat dibatalkan.
                </>
              ) : confirmAction.review.is_moderated ? (
                <>
                  Buka moderasi ulasan dari{' '}
                  <strong className="font-bold text-[var(--jk-ink)]">
                    {confirmAction.review.user_name}
                  </strong>{' '}
                  agar tampil kembali secara publik?
                </>
              ) : (
                <>
                  Tandai ulasan dari{' '}
                  <strong className="font-bold text-[var(--jk-ink)]">
                    {confirmAction.review.user_name}
                  </strong>{' '}
                  sebagai konten yang dimoderasi (disembunyikan dari halaman publik)?
                </>
              )}
            </p>

            <div className="flex items-center justify-end gap-2 border-t border-[var(--jk-cream-300)] pt-4">
              <button
                type="button"
                disabled={Boolean(actionLoadingId)}
                onClick={() => setConfirmAction(null)}
                className="jk-btn-outline text-xs sm:text-sm"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={Boolean(actionLoadingId)}
                onClick={handleConfirm}
                className={
                  confirmAction.mode === 'delete'
                    ? 'inline-flex min-h-11 items-center rounded-[12px] bg-[var(--jk-danger-fill)] px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 sm:text-sm'
                    : 'jk-btn-primary text-xs sm:text-sm'
                }
              >
                {actionLoadingId === confirmAction.review.id
                  ? 'Memproses...'
                  : confirmAction.mode === 'delete'
                    ? 'Ya, Hapus Permanen'
                    : confirmAction.review.is_moderated
                      ? 'Ya, Tampilkan Kembali'
                      : 'Ya, Sembunyikan'}
              </button>
            </div>
          </div>
        )}
      </AnimatedModal>
    </div>
  );
}
