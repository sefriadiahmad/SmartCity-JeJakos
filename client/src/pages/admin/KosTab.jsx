import { useState, useEffect, useId } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  FiCheck,
  FiX,
  FiSearch,
  FiHome,
  FiClock,
  FiEye,
  FiAlertTriangle,
  FiCheckCircle,
} from 'react-icons/fi';
import api from '../../services/api';
import { formatCurrency } from '../../utils/formatCurrency';
import { getPhotoUrl } from '../../utils/imageUrl';
import { JK_MOTION } from '../../lib/gsap';
import AnimatedModal from '../../components/common/AnimatedModal';

const APPROVAL_TABS = [
  { id: '', label: 'Semua Listing' },
  { id: 'false', label: 'Menunggu Verifikasi' },
  { id: 'true', label: 'Terverifikasi' },
];

const TYPE_STYLES = {
  putra: 'bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]',
  putri: 'bg-[var(--jk-cream-200)] text-[var(--jk-wood-600)]',
  campur: 'bg-[var(--jk-cream-100)] text-[var(--jk-ink)]',
};

function KosThumb({ src, alt }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (!showImage) {
    return (
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] border border-[var(--jk-cream-300)] bg-[var(--jk-sage-100)] text-[var(--jk-sage-600)]">
        <FiHome className="h-5 w-5" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={48}
      height={48}
      onError={() => setFailedSrc(src)}
      className="h-12 w-12 shrink-0 rounded-[10px] border border-[var(--jk-cream-300)] object-cover"
    />
  );
}

export default function KosTab() {
  const idPrefix = useId();
  const shouldReduceMotion = useReducedMotion();

  const [kosList, setKosList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [approvalFilter, setApprovalFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [confirmTarget, setConfirmTarget] = useState(null);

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
        if (approvalFilter !== '') params.append('is_approved', approvalFilter);
        if (typeFilter) params.append('type', typeFilter);
        if (statusFilter) params.append('status', statusFilter);

        const res = await api.get(`/admin/kos?${params.toString()}`);
        if (active) {
          setKosList(res.data?.data || []);
          setTotalPages(res.data?.totalPages || 1);
          setTotal(res.data?.total || 0);
        }
      } catch (err) {
        if (active) {
          showFeedback('error', err.response?.data?.error || 'Gagal memuat daftar kos');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [page, search, approvalFilter, typeFilter, statusFilter, refreshKey]);

  const handleConfirmAction = async () => {
    if (!confirmTarget) return;
    const kos = confirmTarget;
    const nextApproved = !kos.is_approved;

    setActionLoadingId(kos.id);
    try {
      const res = await api.put(`/admin/kos/${kos.id}/approve`, { is_approved: nextApproved });
      showFeedback('success', res.data?.message || 'Status persetujuan kos berhasil diperbarui');
      setRefreshKey((k) => k + 1);
      setConfirmTarget(null);
    } catch (err) {
      showFeedback('error', err.response?.data?.error || 'Gagal mengubah status persetujuan kos');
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
            Verifikasi &amp; Listing Kos
          </h1>
          <p className="mt-1 text-sm text-[var(--jk-muted)]">
            Verifikasi properti kos baru sebelum tampil publik di pencarian JeJakos Jambi.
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
        <div className="jk-card space-y-3 p-4">
          <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
            <div
              role="tablist"
              aria-label="Filter status verifikasi kos"
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {APPROVAL_TABS.map((tab) => {
                const isActive = approvalFilter === tab.id;
                return (
                  <button
                    key={tab.id || 'all'}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setApprovalFilter(tab.id);
                      setPage(1);
                    }}
                    className={`relative min-h-10 shrink-0 rounded-[10px] px-3.5 py-1.5 text-xs font-bold transition-colors ${
                      isActive
                        ? 'text-white'
                        : 'text-[var(--jk-muted)] hover:bg-[var(--jk-cream-100)] hover:text-[var(--jk-ink)]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="admin-kos-approval-tab"
                        transition={shouldReduceMotion ? { duration: 0 } : JK_MOTION.springSnappy}
                        className="absolute inset-0 rounded-[10px] bg-[var(--jk-sage-600)]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <label htmlFor={`${idPrefix}-search`} className="sr-only">
                  Cari nama kos, alamat, atau pemilik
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
                  placeholder="Cari nama kos, alamat, pemilik..."
                  className="min-h-10 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] py-1.5 pl-9 pr-3 text-xs font-medium text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
                />
              </div>

              <select
                aria-label="Filter tipe kos"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
                className="min-h-10 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 text-xs font-semibold text-[var(--jk-ink)]"
              >
                <option value="">Semua Tipe</option>
                <option value="putra">Putra</option>
                <option value="putri">Putri</option>
                <option value="campur">Campur</option>
              </select>

              <select
                aria-label="Filter status listing"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="min-h-10 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 text-xs font-semibold text-[var(--jk-ink)]"
              >
                <option value="">Semua Status</option>
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif</option>
              </select>

              {(search || approvalFilter || typeFilter || statusFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setApprovalFilter('');
                    setTypeFilter('');
                    setStatusFilter('');
                    setPage(1);
                  }}
                  className="min-h-10 px-2 text-xs font-bold text-[var(--jk-danger-text)] underline-offset-4 hover:underline"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        <p className="jk-tabular px-1 text-xs font-semibold text-[var(--jk-muted)]">
          Menampilkan {kosList.length} dari {total} properti kos
        </p>

        {/* Table + Mobile Cards */}
        <div className="jk-card overflow-hidden">
          {loading ? (
            <div role="status" className="space-y-3 p-6">
              <span className="sr-only">Memuat daftar kos...</span>
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  aria-hidden="true"
                  className="h-16 animate-pulse rounded-[12px] bg-[var(--jk-cream-200)]"
                />
              ))}
            </div>
          ) : kosList.length === 0 ? (
            <div className="py-16 text-center">
              <FiHome className="mx-auto mb-2 h-8 w-8 text-[var(--jk-sage-600)]" aria-hidden="true" />
              <p className="text-sm font-bold text-[var(--jk-ink)]">Tidak ada data kos ditemukan</p>
              <p className="mt-0.5 text-xs text-[var(--jk-muted)]">
                Coba sesuaikan filter pencarian Anda.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="jk-table-header">
                      <th className="px-4 py-3">Properti Kos</th>
                      <th className="px-4 py-3">Pemilik</th>
                      <th className="px-4 py-3">Tipe &amp; Lokasi</th>
                      <th className="px-4 py-3">Kamar &amp; Harga</th>
                      <th className="px-4 py-3">Verifikasi</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--jk-cream-300)]">
                    {kosList.map((k) => (
                      <tr key={k.id} className="hover:bg-[var(--jk-sage-50)]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <KosThumb
                              src={k.primary_photo ? getPhotoUrl(k.primary_photo) : null}
                              alt={k.name}
                            />
                            <div className="min-w-0">
                              <Link
                                to={`/kos/${k.id}`}
                                target="_blank"
                                className="font-bold text-[var(--jk-ink)] underline-offset-4 hover:text-[var(--jk-wood-500)] hover:underline"
                              >
                                {k.name}
                              </Link>
                              <p className="max-w-xs truncate text-[11px] text-[var(--jk-muted)]">
                                {k.address}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-bold text-[var(--jk-ink)]">
                            {k.owner_name || `Pemilik #${k.owner_id}`}
                          </p>
                          <p className="jk-tabular text-[11px] text-[var(--jk-muted)]">
                            {k.owner_phone || '-'}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                              TYPE_STYLES[k.type] || TYPE_STYLES.campur
                            }`}
                          >
                            {k.type}
                          </span>
                          <p className="mt-1 text-[11px] text-[var(--jk-muted)]">
                            {k.district || 'Kota Jambi'}
                          </p>
                        </td>
                        <td className="jk-tabular px-4 py-3">
                          <p className="font-bold text-[var(--jk-wood-500)]">
                            {k.min_price > 0 ? `${formatCurrency(k.min_price)}/bln` : '-'}
                          </p>
                          <p className="text-[11px] text-[var(--jk-muted)]">
                            {k.available_rooms || 0} / {k.total_rooms || 0} unit tersedia
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          {k.is_approved ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-success-text)]">
                              <FiCheck className="h-3 w-3" aria-hidden="true" />
                              <span>Terverifikasi</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-warn-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-warn-text)]">
                              <FiClock className="h-3 w-3" aria-hidden="true" />
                              <span>Menunggu</span>
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              to={`/kos/${k.id}`}
                              target="_blank"
                              aria-label={`Lihat pratinjau ${k.name}`}
                              className="flex min-h-10 min-w-10 items-center justify-center rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] text-[var(--jk-ink)] hover:bg-[var(--jk-sage-50)]"
                            >
                              <FiEye className="h-4 w-4" aria-hidden="true" />
                            </Link>
                            <button
                              type="button"
                              disabled={actionLoadingId === k.id}
                              onClick={() => setConfirmTarget(k)}
                              className={`min-h-10 rounded-[10px] px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-50 ${
                                k.is_approved
                                  ? 'border border-[var(--jk-warn-fill)]/40 bg-[var(--jk-warn-bg)] text-[var(--jk-warn-text)]'
                                  : 'bg-[var(--jk-wood-500)] text-white hover:bg-[var(--jk-wood-600)]'
                              }`}
                            >
                              {actionLoadingId === k.id
                                ? 'Memproses...'
                                : k.is_approved
                                  ? 'Batalkan'
                                  : 'Setujui Listing'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Reflow Cards */}
              <div className="divide-y divide-[var(--jk-cream-300)] md:hidden">
                {kosList.map((k) => (
                  <div key={k.id} className="space-y-3 p-4">
                    <div className="flex items-start gap-3">
                      <KosThumb
                        src={k.primary_photo ? getPhotoUrl(k.primary_photo) : null}
                        alt={k.name}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            to={`/kos/${k.id}`}
                            target="_blank"
                            className="truncate text-sm font-bold text-[var(--jk-ink)] hover:underline"
                          >
                            {k.name}
                          </Link>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              TYPE_STYLES[k.type] || TYPE_STYLES.campur
                            }`}
                          >
                            {k.type}
                          </span>
                        </div>
                        <p className="truncate text-xs text-[var(--jk-muted)]">
                          {k.district || 'Kota Jambi'} / {k.owner_name || `Pemilik #${k.owner_id}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="jk-tabular font-extrabold text-[var(--jk-wood-500)]">
                        {k.min_price > 0 ? `${formatCurrency(k.min_price)}/bln` : '-'}
                      </span>
                      {k.is_approved ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-success-text)]">
                          <FiCheck className="h-3 w-3" aria-hidden="true" />
                          <span>Terverifikasi</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-warn-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-warn-text)]">
                          <FiClock className="h-3 w-3" aria-hidden="true" />
                          <span>Menunggu</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/kos/${k.id}`}
                        target="_blank"
                        className="jk-btn-outline min-h-10 px-3 py-2 text-xs"
                      >
                        Pratinjau
                      </Link>
                      <button
                        type="button"
                        disabled={actionLoadingId === k.id}
                        onClick={() => setConfirmTarget(k)}
                        className={`min-h-10 flex-1 rounded-[10px] px-3 py-2 text-xs font-bold disabled:opacity-50 ${
                          k.is_approved
                            ? 'border border-[var(--jk-warn-fill)]/40 bg-[var(--jk-warn-bg)] text-[var(--jk-warn-text)]'
                            : 'bg-[var(--jk-wood-500)] text-white hover:bg-[var(--jk-wood-600)]'
                        }`}
                      >
                        {actionLoadingId === k.id
                          ? 'Memproses...'
                          : k.is_approved
                            ? 'Batalkan Listing'
                            : 'Setujui Listing'}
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
        isOpen={Boolean(confirmTarget)}
        onClose={() => {
          if (!actionLoadingId) setConfirmTarget(null);
        }}
        title={
          confirmTarget?.is_approved ? 'Batalkan Persetujuan Kos' : 'Setujui Listing Kos'
        }
        subtitle={confirmTarget?.name}
        maxWidthClass="max-w-md"
      >
        {confirmTarget && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-4 text-sm leading-relaxed text-[var(--jk-ink-body)]">
              {confirmTarget.is_approved ? (
                <FiAlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--jk-warn-text)]"
                  aria-hidden="true"
                />
              ) : (
                <FiCheckCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--jk-success-text)]"
                  aria-hidden="true"
                />
              )}
              <p>
                {confirmTarget.is_approved ? (
                  <>
                    Yakin ingin menyembunyikan listing kos{' '}
                    <strong className="font-bold text-[var(--jk-ink)]">
                      {confirmTarget.name}
                    </strong>{' '}
                    dari pencarian publik pencari kos?
                  </>
                ) : (
                  <>
                    Yakin ingin menyetujui listing kos{' '}
                    <strong className="font-bold text-[var(--jk-ink)]">
                      {confirmTarget.name}
                    </strong>{' '}
                    agar langsung terverifikasi dan muncul di pencarian publik?
                  </>
                )}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[var(--jk-cream-300)] pt-4">
              <button
                type="button"
                disabled={Boolean(actionLoadingId)}
                onClick={() => setConfirmTarget(null)}
                className="jk-btn-outline text-xs sm:text-sm"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={Boolean(actionLoadingId)}
                onClick={handleConfirmAction}
                className={
                  confirmTarget.is_approved
                    ? 'inline-flex min-h-11 items-center rounded-[12px] bg-[var(--jk-warn-fill)] px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 sm:text-sm'
                    : 'jk-btn-primary text-xs sm:text-sm'
                }
              >
                {actionLoadingId === confirmTarget.id
                  ? 'Memproses...'
                  : confirmTarget.is_approved
                    ? 'Ya, Batalkan Listing'
                    : 'Ya, Setujui Listing'}
              </button>
            </div>
          </div>
        )}
      </AnimatedModal>
    </div>
  );
}
