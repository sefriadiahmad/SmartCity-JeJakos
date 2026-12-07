import { useState, useEffect, useId } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  FiAlertTriangle,
  FiCheck,
  FiCheckCircle,
  FiClock,
  FiEye,
  FiGrid,
  FiHome,
  FiList,
  FiMapPin,
  FiPhone,
  FiRotateCcw,
  FiSearch,
  FiSlash,
  FiStar,
  FiUser,
  FiX,
} from 'react-icons/fi';
import api from '../../services/api';
import { formatCurrency } from '../../utils/formatCurrency';
import { getPhotoUrl } from '../../utils/imageUrl';
import { JK_MOTION } from '../../lib/gsap';
import AnimatedModal from '../../components/common/AnimatedModal';

const EMPTY_SUMMARY = {
  total: 0,
  pending: 0,
  approved: 0,
  rejected: 0,
  ownerDeactivated: 0,
  activeCount: 0,
  inactiveCount: 0,
  putraCount: 0,
  putriCount: 0,
  campurCount: 0,
};

const APPROVAL_TABS = [
  { id: '', label: 'Semua Listing', countKey: 'total' },
  { id: 'pending', label: 'Menunggu Verifikasi', countKey: 'pending', highlightWarn: true },
  { id: 'approved', label: 'Terverifikasi', countKey: 'approved' },
  { id: 'rejected', label: 'Ditolak', countKey: 'rejected' },
];

const TYPE_STYLES = {
  putra: 'bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]',
  putri: 'bg-[var(--jk-cream-200)] text-[var(--jk-wood-600)]',
  campur: 'bg-[var(--jk-cream-100)] text-[var(--jk-ink)]',
};

function getKosApprovalStatus(kos) {
  if (kos?.approval_status) return kos.approval_status;
  return kos?.is_approved ? 'approved' : 'pending';
}

function KosThumb({ src, alt, variant = 'square' }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (variant === 'banner') {
    if (!showImage) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[var(--jk-sage-100)] text-[var(--jk-sage-600)]">
          <FiHome className="h-7 w-7" aria-hidden="true" />
          <span className="mt-1 text-[11px] font-semibold">Belum ada foto</span>
        </div>
      );
    }
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFailedSrc(src)}
        className="h-full w-full object-cover"
      />
    );
  }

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
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [approvalFilter, setApprovalFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'grid'
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [confirmState, setConfirmState] = useState(null); // { mode: 'approve' | 'revoke' | 'reject', kos }

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    window.setTimeout(() => setFeedback({ type: '', message: '' }), 4500);
  };

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: viewMode === 'grid' ? '9' : '10',
        });
        if (search.trim()) params.append('search', search.trim());
        if (approvalFilter) params.append('approval_status', approvalFilter);
        if (typeFilter) params.append('type', typeFilter);
        if (statusFilter) params.append('status', statusFilter);
        if (sortBy && sortBy !== 'newest') params.append('sort', sortBy);

        const res = await api.get(`/admin/kos?${params.toString()}`);
        if (active) {
          setKosList(res.data?.data || []);
          setSummary(res.data?.summary || EMPTY_SUMMARY);
          setTotalPages(Math.max(1, res.data?.totalPages || 1));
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
  }, [page, search, approvalFilter, typeFilter, statusFilter, sortBy, viewMode, refreshKey]);

  const handleConfirmAction = async () => {
    if (!confirmState) return;
    const { mode, kos } = confirmState;

    setActionLoadingId(kos.id);
    try {
      let res;
      if (mode === 'reject') {
        res = await api.put(`/admin/kos/${kos.id}/reject`);
      } else {
        res = await api.put(`/admin/kos/${kos.id}/approve`, {
          is_approved: mode === 'approve',
        });
      }
      showFeedback('success', res.data?.message || 'Status listing kos berhasil diperbarui');
      setRefreshKey((k) => k + 1);
      setConfirmState(null);
    } catch (err) {
      showFeedback('error', err.response?.data?.error || 'Gagal mengubah status listing kos');
    } finally {
      setActionLoadingId(null);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setApprovalFilter('');
    setTypeFilter('');
    setStatusFilter('');
    setSortBy('newest');
    setPage(1);
  };

  const hasFilters = Boolean(
    search.trim() || approvalFilter || typeFilter || statusFilter || sortBy !== 'newest'
  );

  const renderVerificationBadge = (kos, inline = false) => {
    const status = getKosApprovalStatus(kos);
    return (
      <div className={inline ? 'flex flex-wrap items-center gap-1.5' : 'flex flex-col items-start gap-1'}>
        {status === 'approved' ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-success-text)]">
            <FiCheck className="h-3 w-3" aria-hidden="true" />
            <span>Terverifikasi</span>
          </span>
        ) : status === 'rejected' ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-danger-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-danger-text)]">
            <FiSlash className="h-3 w-3" aria-hidden="true" />
            <span>Ditolak</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-warn-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-warn-text)]">
            <FiClock className="h-3 w-3" aria-hidden="true" />
            <span>Menunggu</span>
          </span>
        )}
        {kos.owner_is_deleted ? (
          <span className="inline-flex items-center rounded-full border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--jk-danger-text)]">
            Pemilik Nonaktif
          </span>
        ) : kos.status === 'inactive' && status !== 'rejected' ? (
          <span className="inline-flex items-center rounded-full bg-[var(--jk-cream-200)] px-2 py-0.5 text-[10px] font-bold text-[var(--jk-muted)]">
            Nonaktif
          </span>
        ) : null}
      </div>
    );
  };

  const renderKosActions = (k, fullWidth = false) => {
    const approvalStatus = getKosApprovalStatus(k);
    const isBusy = actionLoadingId === k.id;

    return (
      <div className={`flex flex-wrap items-center gap-1.5 ${fullWidth ? 'w-full' : 'justify-end'}`}>
        <Link
          to={`/kos/${k.id}`}
          target="_blank"
          aria-label={`Lihat pratinjau ${k.name}`}
          className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 text-xs font-bold text-[var(--jk-ink)] transition-colors hover:bg-[var(--jk-sage-50)] ${
            fullWidth ? '' : 'min-w-10 px-2.5'
          }`}
        >
          <FiEye className="h-4 w-4" aria-hidden="true" />
          {fullWidth && <span>Pratinjau</span>}
        </Link>

        {k.owner_is_deleted ? (
          <span className="inline-flex min-h-10 flex-1 items-center justify-center rounded-[10px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] px-3 text-[11px] font-semibold text-[var(--jk-muted)]">
            Pemilik Nonaktif
          </span>
        ) : (
          <>
            {approvalStatus === 'approved' ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setConfirmState({ mode: 'revoke', kos: k })}
                className={`min-h-10 rounded-[10px] border border-[var(--jk-warn-fill)]/40 bg-[var(--jk-warn-bg)] px-3 py-1.5 text-xs font-bold text-[var(--jk-warn-text)] transition-colors hover:opacity-90 disabled:opacity-50 ${
                  fullWidth ? 'flex-1' : ''
                }`}
              >
                {isBusy ? 'Memproses...' : 'Batalkan'}
              </button>
            ) : (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setConfirmState({ mode: 'approve', kos: k })}
                className={`min-h-10 rounded-[10px] bg-[var(--jk-sage-600)] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[var(--jk-sage-700)] disabled:opacity-50 ${
                  fullWidth ? 'flex-1' : ''
                }`}
              >
                {isBusy ? 'Memproses...' : 'Setujui'}
              </button>
            )}

            {approvalStatus !== 'rejected' && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setConfirmState({ mode: 'reject', kos: k })}
                className={`min-h-10 rounded-[10px] border border-[var(--jk-danger-fill)]/45 bg-[var(--jk-danger-bg)] px-3 py-1.5 text-xs font-bold text-[var(--jk-danger-text)] transition-colors hover:bg-[var(--jk-danger-fill)] hover:text-white disabled:opacity-50 ${
                  fullWidth ? 'flex-1' : ''
                }`}
              >
                Tolak Listing
              </button>
            )}
          </>
        )}
      </div>
    );
  };

  const renderOccupancyMeter = (available, totalRooms) => {
    const safeTotal = Number(totalRooms || 0);
    const safeAvail = Number(available || 0);
    const occupied = Math.max(0, safeTotal - safeAvail);
    const pct = safeTotal > 0 ? Math.round((occupied / safeTotal) * 100) : 0;

    return (
      <div className="space-y-1">
        <p className="jk-tabular text-[11px] text-[var(--jk-muted)]">
          <strong className="font-bold text-[var(--jk-ink-body)]">{safeAvail}</strong> / {safeTotal}{' '}
          tersedia
        </p>
        {safeTotal > 0 && (
          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[var(--jk-cream-200)]">
            <div
              className="h-full rounded-full bg-[var(--jk-sage-600)] transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
      </div>
    );
  };

  const modalCopy = (() => {
    if (!confirmState) return null;
    const { mode, kos } = confirmState;
    if (mode === 'reject') {
      return {
        title: 'Tolak Listing Kos',
        icon: 'danger',
        confirmLabel: 'Ya, Tolak Listing',
        confirmClass:
          'inline-flex min-h-11 items-center rounded-[12px] bg-[var(--jk-danger-fill)] px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 sm:text-sm',
        body: (
          <>
            Yakin ingin menolak listing kos{' '}
            <strong className="font-bold text-[var(--jk-ink)]">{kos.name}</strong>? Listing akan
            berstatus ditolak, dinonaktifkan dari pencarian publik, dan tidak dapat diajukan
            pemesanan baru.
          </>
        ),
      };
    }
    if (mode === 'revoke') {
      return {
        title: 'Batalkan Persetujuan Kos',
        icon: 'warn',
        confirmLabel: 'Ya, Batalkan Listing',
        confirmClass:
          'inline-flex min-h-11 items-center rounded-[12px] bg-[var(--jk-warn-fill)] px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 sm:text-sm',
        body: (
          <>
            Yakin ingin menyembunyikan listing kos{' '}
            <strong className="font-bold text-[var(--jk-ink)]">{kos.name}</strong> dari pencarian
            publik pencari kos dan mengembalikannya ke antrean verifikasi?
          </>
        ),
      };
    }
    return {
      title: 'Setujui Listing Kos',
      icon: 'success',
      confirmLabel: 'Ya, Setujui Listing',
      confirmClass: 'jk-btn-primary text-xs sm:text-sm',
      body: (
        <>
          Yakin ingin menyetujui listing kos{' '}
          <strong className="font-bold text-[var(--jk-ink)]">{kos.name}</strong> agar terverifikasi,
          aktif, dan muncul di pencarian publik?
        </>
      ),
    };
  })();

  return (
    <div className="flex-1 bg-[var(--jk-cream-50)] py-7 sm:py-8">
      <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
        {/* Header + Pending Queue Shortcut */}
        <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="jk-label text-[var(--jk-sage-700)]">Moderasi properti</p>
            <h1 className="jk-display mt-1 text-[clamp(1.6rem,2vw+0.8rem,2.2rem)] font-semibold leading-tight text-[var(--jk-ink)]">
              Data &amp; Verifikasi Listing Kos
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[var(--jk-muted)]">
              Tinjau, verifikasi, atau tolak listing properti kos di Provinsi Jambi sebelum tampil publik kepada pencari hunian.
            </p>
          </div>

          {summary.pending > 0 && approvalFilter !== 'pending' && (
            <button
              type="button"
              onClick={() => {
                setApprovalFilter('pending');
                setPage(1);
              }}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-[12px] border border-[var(--jk-warn-fill)]/45 bg-[var(--jk-warn-bg)] px-4 py-2 text-xs font-bold text-[var(--jk-warn-text)] transition-colors hover:opacity-90 lg:self-auto"
            >
              <FiClock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="jk-tabular">{summary.pending} Kos Menunggu Verifikasi</span>
            </button>
          )}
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

        {/* Interactive KPI Summary Strip */}
        <section
          aria-label="Ringkasan properti kos"
          className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        >
          <button
            type="button"
            onClick={() => {
              setApprovalFilter('');
              setPage(1);
            }}
            className={`jk-card jk-card-interactive p-4 text-left ${
              approvalFilter === '' ? 'border-[var(--jk-sage-600)] bg-[var(--jk-sage-50)]' : ''
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
              <span>Total Properti</span>
              <FiHome className="h-4 w-4 text-[var(--jk-sage-600)]" aria-hidden="true" />
            </div>
            <p className="jk-tabular mt-1.5 text-2xl font-extrabold text-[var(--jk-ink)]">
              {summary.total}
            </p>
            <p className="jk-tabular mt-0.5 text-xs text-[var(--jk-muted)]">
              {summary.activeCount} aktif, {summary.inactiveCount} nonaktif
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setApprovalFilter('pending');
              setPage(1);
            }}
            className={`jk-card jk-card-interactive p-4 text-left ${
              approvalFilter === 'pending'
                ? 'border-[var(--jk-warn-fill)] bg-[var(--jk-warn-bg)]'
                : summary.pending > 0
                  ? 'border-[var(--jk-warn-fill)]/45 bg-[var(--jk-warn-bg)]/60'
                  : ''
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--jk-warn-text)]">
              <span>Menunggu ACC</span>
              <FiClock className="h-4 w-4 text-[var(--jk-warn-text)]" aria-hidden="true" />
            </div>
            <p className="jk-tabular mt-1.5 text-2xl font-extrabold text-[var(--jk-ink)]">
              {summary.pending}
            </p>
            <p className="mt-0.5 text-xs text-[var(--jk-muted)]">
              {summary.pending > 0 ? 'Perlu verifikasi admin' : 'Antrean bersih'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setApprovalFilter('approved');
              setPage(1);
            }}
            className={`jk-card jk-card-interactive p-4 text-left ${
              approvalFilter === 'approved'
                ? 'border-[var(--jk-sage-600)] bg-[var(--jk-sage-100)]'
                : ''
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--jk-sage-700)]">
              <span>Terverifikasi</span>
              <FiCheckCircle className="h-4 w-4 text-[var(--jk-sage-700)]" aria-hidden="true" />
            </div>
            <p className="jk-tabular mt-1.5 text-2xl font-extrabold text-[var(--jk-ink)]">
              {summary.approved}
            </p>
            <p className="jk-tabular mt-0.5 text-xs text-[var(--jk-muted)]">
              {summary.putraCount} putra, {summary.putriCount} putri, {summary.campurCount} campur
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setApprovalFilter('rejected');
              setPage(1);
            }}
            className={`jk-card jk-card-interactive p-4 text-left ${
              approvalFilter === 'rejected'
                ? 'border-[var(--jk-danger-fill)] bg-[var(--jk-danger-bg)]'
                : ''
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--jk-danger-text)]">
              <span>Ditolak</span>
              <FiSlash className="h-4 w-4 text-[var(--jk-danger-text)]" aria-hidden="true" />
            </div>
            <p className="jk-tabular mt-1.5 text-2xl font-extrabold text-[var(--jk-ink)]">
              {summary.rejected}
            </p>
            <p className="jk-tabular mt-0.5 text-xs text-[var(--jk-muted)]">
              {summary.ownerDeactivated} listing pemilik nonaktif
            </p>
          </button>
        </section>

        {/* Dual-Layer Filter Workspace */}
        <div className="jk-card space-y-4 p-4">
          <div className="border-b border-[var(--jk-cream-300)] pb-3">
            <div
              role="tablist"
              aria-label="Filter status verifikasi kos"
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {APPROVAL_TABS.map((tab) => {
                const isActive = approvalFilter === tab.id;
                const count = summary[tab.countKey] ?? 0;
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
                    className={`relative inline-flex min-h-10 shrink-0 items-center gap-2 rounded-[10px] px-3.5 py-1.5 text-xs font-bold transition-colors ${
                      isActive
                        ? 'text-white'
                        : 'border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink-body)] hover:border-[var(--jk-sage-border)] hover:text-[var(--jk-ink)]'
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
                    <span
                      className={`jk-tabular relative z-10 inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : tab.highlightWarn && count > 0
                            ? 'bg-[var(--jk-warn-bg)] text-[var(--jk-warn-text)]'
                            : 'bg-[var(--jk-cream-200)] text-[var(--jk-muted)]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1">
                <label htmlFor={`${idPrefix}-search`} className="sr-only">
                  Cari nama kos, alamat, kecamatan, atau pemilik
                </label>
                <FiSearch
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--jk-muted)]"
                  aria-hidden="true"
                />
                <input
                  id={`${idPrefix}-search`}
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Cari nama kos, alamat, kecamatan, pemilik..."
                  className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] py-2 pl-10 pr-3.5 text-xs font-medium text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)] sm:text-sm"
                />
              </div>

              <select
                aria-label="Filter tipe kos"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
                className="min-h-11 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-2 text-xs font-semibold text-[var(--jk-ink)]"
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
                className="min-h-11 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-2 text-xs font-semibold text-[var(--jk-ink)]"
              >
                <option value="">Semua Status</option>
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif</option>
              </select>

              <select
                aria-label="Urutkan listing kos"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                className="min-h-11 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-2 text-xs font-semibold text-[var(--jk-ink)]"
              >
                <option value="newest">Terbaru</option>
                <option value="price_asc">Harga Termurah</option>
                <option value="price_desc">Harga Termahal</option>
                <option value="rating_desc">Rating Tertinggi</option>
              </select>

              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] px-3 py-2 text-xs font-bold text-[var(--jk-ink)] hover:bg-[var(--jk-sage-50)]"
                >
                  <FiRotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 xl:justify-end">
              <span className="jk-tabular text-xs font-semibold text-[var(--jk-muted)]">
                Menampilkan {kosList.length} dari {total} properti
              </span>

              <div
                role="group"
                aria-label="Mode tampilan daftar kos"
                className="hidden items-center rounded-[10px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-0.5 md:inline-flex"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  aria-pressed={viewMode === 'table'}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-bold transition-colors ${
                    viewMode === 'table'
                      ? 'bg-[var(--jk-cream-50)] text-[var(--jk-ink)] shadow-xs'
                      : 'text-[var(--jk-muted)] hover:text-[var(--jk-ink)]'
                  }`}
                >
                  <FiList className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tabel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-pressed={viewMode === 'grid'}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-bold transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-[var(--jk-cream-50)] text-[var(--jk-ink)] shadow-xs'
                      : 'text-[var(--jk-muted)] hover:text-[var(--jk-ink)]'
                  }`}
                >
                  <FiGrid className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kartu</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Data Area */}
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
                Coba sesuaikan tab verifikasi, tipe, atau kata kunci pencarian.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table Mode */}
              {viewMode === 'table' && (
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="jk-table-header">
                        <th className="px-4 py-3">Properti Kos</th>
                        <th className="px-4 py-3">Pemilik</th>
                        <th className="px-4 py-3">Tipe &amp; Lokasi</th>
                        <th className="px-4 py-3">Tarif &amp; Okupansi</th>
                        <th className="px-4 py-3">Verifikasi</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--jk-cream-300)]">
                      {kosList.map((k) => (
                        <tr
                          key={k.id}
                          className={`hover:bg-[var(--jk-sage-50)] ${
                            k.owner_is_deleted ? 'bg-[var(--jk-cream-100)]/60 opacity-85' : ''
                          }`}
                        >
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
                          <td className="px-4 py-3">
                            <p className="jk-tabular font-bold text-[var(--jk-wood-500)]">
                              {k.min_price > 0 ? `${formatCurrency(k.min_price)}/bln` : '-'}
                            </p>
                            <div className="mt-1">
                              {renderOccupancyMeter(k.available_rooms, k.total_rooms)}
                            </div>
                          </td>
                          <td className="px-4 py-3">{renderVerificationBadge(k)}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            {renderKosActions(k)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Desktop Card Grid Mode */}
              {viewMode === 'grid' && (
                <div className="hidden grid-cols-2 gap-4 p-4 md:grid lg:grid-cols-3">
                  {kosList.map((k) => {
                    const status = getKosApprovalStatus(k);
                    return (
                      <article
                        key={k.id}
                        className={`flex flex-col overflow-hidden rounded-[16px] border transition-colors ${
                          k.owner_is_deleted
                            ? 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)]/70 opacity-85'
                            : status === 'pending'
                              ? 'border-[var(--jk-warn-fill)]/45 bg-[var(--jk-cream-50)]'
                              : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] hover:border-[var(--jk-sage-border)]'
                        }`}
                      >
                        <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-[var(--jk-cream-300)] bg-[var(--jk-sage-100)]">
                          <KosThumb
                            src={k.primary_photo ? getPhotoUrl(k.primary_photo) : null}
                            alt={k.name}
                            variant="banner"
                          />
                          <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase shadow-xs ${
                                TYPE_STYLES[k.type] || TYPE_STYLES.campur
                              }`}
                            >
                              {k.type}
                            </span>
                          </div>
                          {k.avg_rating > 0 && (
                            <span className="jk-tabular absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[var(--jk-cream-50)]/95 px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-ink)] shadow-xs">
                              <FiStar
                                className="h-3 w-3 fill-[var(--jk-warn-fill)] text-[var(--jk-warn-fill)]"
                                aria-hidden="true"
                              />
                              <span>{k.avg_rating}</span>
                            </span>
                          )}
                        </div>

                        <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                          <div className="space-y-3">
                            <div className="space-y-1.5">
                              {renderVerificationBadge(k, true)}
                              <Link
                                to={`/kos/${k.id}`}
                                target="_blank"
                                className="block truncate text-sm font-bold text-[var(--jk-ink)] hover:text-[var(--jk-wood-500)] hover:underline"
                              >
                                {k.name}
                              </Link>
                              <p className="flex items-start gap-1.5 text-xs text-[var(--jk-muted)]">
                                <FiMapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span className="line-clamp-2">
                                  {k.district ? `${k.district} / ` : ''}
                                  {k.address}
                                </span>
                              </p>
                            </div>

                            <div className="grid grid-cols-2 gap-2 rounded-[12px] bg-[var(--jk-cream-100)] p-3 text-xs">
                              <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
                                  Mulai dari
                                </p>
                                <p className="jk-tabular mt-0.5 font-extrabold text-[var(--jk-wood-500)]">
                                  {k.min_price > 0 ? `${formatCurrency(k.min_price)}/bln` : '-'}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
                                  Ketersediaan
                                </p>
                                <div className="mt-0.5">
                                  {renderOccupancyMeter(k.available_rooms, k.total_rooms)}
                                </div>
                              </div>
                            </div>

                            <div className="space-y-1 text-xs text-[var(--jk-ink-body)]">
                              <p className="flex items-center gap-1.5 truncate font-semibold">
                                <FiUser className="h-3.5 w-3.5 shrink-0 text-[var(--jk-muted)]" aria-hidden="true" />
                                <span className="truncate">
                                  {k.owner_name || `Pemilik #${k.owner_id}`}
                                </span>
                              </p>
                              {k.owner_phone && (
                                <p className="jk-tabular flex items-center gap-1.5 text-[11px] text-[var(--jk-muted)]">
                                  <FiPhone className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  <span>{k.owner_phone}</span>
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="border-t border-[var(--jk-cream-300)] pt-3">
                            {renderKosActions(k, true)}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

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
                      <div>
                        <span className="jk-tabular font-extrabold text-[var(--jk-wood-500)]">
                          {k.min_price > 0 ? `${formatCurrency(k.min_price)}/bln` : '-'}
                        </span>
                        <span className="jk-tabular ml-2 text-[11px] text-[var(--jk-muted)]">
                          ({k.available_rooms || 0}/{k.total_rooms || 0} tersedia)
                        </span>
                      </div>
                      {renderVerificationBadge(k, true)}
                    </div>

                    {renderKosActions(k, true)}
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
        isOpen={Boolean(confirmState)}
        onClose={() => {
          if (!actionLoadingId) setConfirmState(null);
        }}
        title={modalCopy?.title || 'Konfirmasi Aksi'}
        subtitle={confirmState?.kos?.name}
        maxWidthClass="max-w-md"
      >
        {confirmState && modalCopy && (
          <div className="space-y-4">
            <div
              className={`flex items-start gap-3 rounded-[12px] border p-4 text-sm leading-relaxed ${
                modalCopy.icon === 'danger'
                  ? 'border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)]'
                  : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink-body)]'
              }`}
            >
              {modalCopy.icon === 'danger' ? (
                <FiSlash
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--jk-danger-text)]"
                  aria-hidden="true"
                />
              ) : modalCopy.icon === 'warn' ? (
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
              <p>{modalCopy.body}</p>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[var(--jk-cream-300)] pt-4">
              <button
                type="button"
                disabled={Boolean(actionLoadingId)}
                onClick={() => setConfirmState(null)}
                className="jk-btn-outline text-xs sm:text-sm"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={Boolean(actionLoadingId)}
                onClick={handleConfirmAction}
                className={modalCopy.confirmClass}
              >
                {actionLoadingId === confirmState.kos.id ? 'Memproses...' : modalCopy.confirmLabel}
              </button>
            </div>
          </div>
        )}
      </AnimatedModal>
    </div>
  );
}
