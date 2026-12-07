import { useState, useEffect, useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  FiAlertTriangle,
  FiCheck,
  FiCheckCircle,
  FiClock,
  FiGrid,
  FiHome,
  FiList,
  FiMail,
  FiPhone,
  FiRotateCcw,
  FiSearch,
  FiShield,
  FiSlash,
  FiTrash2,
  FiUser,
  FiUserCheck,
  FiUserX,
  FiUsers,
  FiX,
} from 'react-icons/fi';
import api from '../../services/api';
import { getPhotoUrl } from '../../utils/imageUrl';
import { JK_MOTION } from '../../lib/gsap';
import AnimatedModal from '../../components/common/AnimatedModal';

const EMPTY_SUMMARY = {
  totalActive: 0,
  pendingOwners: 0,
  approvedOwners: 0,
  pencariCount: 0,
  adminCount: 0,
  verifiedEmailCount: 0,
  unverifiedEmailCount: 0,
  deletedCount: 0,
};

const ROLE_SEGMENTS = [
  { id: 'all', label: 'Semua Aktif', countKey: 'totalActive' },
  { id: 'pending_owner', label: 'Calon Pemilik', countKey: 'pendingOwners', highlightWarn: true },
  { id: 'approved_owner', label: 'Pemilik Kos', countKey: 'approvedOwners' },
  { id: 'pencari', label: 'Pencari Kos', countKey: 'pencariCount' },
  { id: 'admin', label: 'Admin', countKey: 'adminCount' },
  { id: 'deleted', label: 'Nonaktif / Dihapus', countKey: 'deletedCount' },
];

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '-';

function UserThumb({ src, name, dimmed = false }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (!showImage) {
    return (
      <div
        aria-hidden="true"
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
          dimmed
            ? 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-200)] text-[var(--jk-muted)]'
            : 'border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]'
        }`}
      >
        {(name || 'U')[0].toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name || 'Pengguna'}
      width={40}
      height={40}
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className={`h-10 w-10 shrink-0 rounded-full border border-[var(--jk-sage-border)] object-cover ${
        dimmed ? 'opacity-60 grayscale' : ''
      }`}
    />
  );
}

export default function UsersTab() {
  const idPrefix = useId();
  const shouldReduceMotion = useReducedMotion();

  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [segment, setSegment] = useState('all');
  const [verifiedFilter, setVerifiedFilter] = useState('');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'grid'
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [confirmState, setConfirmState] = useState(null); // { mode: 'approve' | 'revoke' | 'reject' | 'delete', user }

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    window.setTimeout(() => setFeedback({ type: '', message: '' }), 5000);
  };

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: viewMode === 'grid' ? '12' : '10',
          segment,
        });
        if (search.trim()) params.append('search', search.trim());
        if (verifiedFilter !== '') params.append('is_verified', verifiedFilter);

        const res = await api.get(`/admin/users?${params.toString()}`);
        if (active) {
          setUsers(res.data?.data || []);
          setSummary(res.data?.summary || EMPTY_SUMMARY);
          setTotalPages(Math.max(1, res.data?.totalPages || 1));
          setTotal(res.data?.total || 0);
        }
      } catch (err) {
        if (active) {
          showFeedback('error', err.response?.data?.error || 'Gagal memuat daftar pengguna');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [page, segment, verifiedFilter, search, viewMode, refreshKey]);

  const handleConfirmAction = async () => {
    if (!confirmState) return;
    const { mode, user: targetUser } = confirmState;

    setActionLoadingId(targetUser.id);
    try {
      let res;
      if (mode === 'approve') {
        res = await api.put(`/admin/users/${targetUser.id}/approve`, { is_approved: true });
      } else if (mode === 'revoke') {
        res = await api.put(`/admin/users/${targetUser.id}/approve`, { is_approved: false });
      } else if (mode === 'reject') {
        res = await api.put(`/admin/users/${targetUser.id}/reject`);
      } else if (mode === 'delete') {
        res = await api.delete(`/admin/users/${targetUser.id}`);
      }
      showFeedback('success', res?.data?.message || 'Perubahan pengguna berhasil disimpan');
      setRefreshKey((k) => k + 1);
      setConfirmState(null);
    } catch (err) {
      showFeedback('error', err.response?.data?.error || 'Gagal memproses tindakan pada pengguna');
    } finally {
      setActionLoadingId(null);
    }
  };

  const resetFilters = () => {
    setSegment('all');
    setVerifiedFilter('');
    setSearch('');
    setPage(1);
  };

  const hasFilters = segment !== 'all' || verifiedFilter !== '' || Boolean(search.trim());

  const renderRoleBadge = (u) => {
    if (u.is_deleted) {
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-danger-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-danger-text)]">
            <FiUserX className="h-3 w-3" aria-hidden="true" />
            <span>Dinonaktifkan</span>
          </span>
          <span className="rounded-full bg-[var(--jk-cream-200)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--jk-muted)]">
            {u.role}
          </span>
        </div>
      );
    }
    if (u.role === 'admin') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-cream-200)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-wood-600)]">
          <FiShield className="h-3 w-3" aria-hidden="true" />
          <span>Admin</span>
        </span>
      );
    }
    if (u.role === 'pemilik' && u.is_approved) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-sage-100)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-sage-700)]">
          <FiHome className="h-3 w-3" aria-hidden="true" />
          <span>Pemilik Kos</span>
        </span>
      );
    }
    if (u.role === 'pemilik' && !u.is_approved) {
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-warn-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-warn-text)]">
            <FiClock className="h-3 w-3" aria-hidden="true" />
            <span>Calon Pemilik</span>
          </span>
          <span className="text-[10px] font-semibold text-[var(--jk-muted)]">Aktif: Pencari</span>
        </div>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-cream-100)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-ink-body)]">
        <FiUser className="h-3 w-3" aria-hidden="true" />
        <span>Pencari Kos</span>
      </span>
    );
  };

  const renderVerificationPills = (u) => (
    <div className="flex flex-wrap items-center gap-1.5">
      {u.is_verified ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-success-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--jk-success-text)]">
          <FiCheck className="h-3 w-3" aria-hidden="true" />
          <span>Email OK</span>
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-warn-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--jk-warn-text)]">
          <FiClock className="h-3 w-3" aria-hidden="true" />
          <span>Email Belum Verif</span>
        </span>
      )}

      {!u.is_deleted && u.role === 'pemilik' && u.is_approved && (
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--jk-sage-border)] bg-[var(--jk-sage-50)] px-2 py-0.5 text-[10px] font-bold text-[var(--jk-sage-700)]">
          <FiUserCheck className="h-3 w-3" aria-hidden="true" />
          <span>Mitra Disetujui</span>
        </span>
      )}

      {!u.is_deleted && u.role === 'pemilik' && !u.is_approved && (
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--jk-warn-fill)]/35 bg-[var(--jk-warn-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--jk-warn-text)]">
          <FiClock className="h-3 w-3" aria-hidden="true" />
          <span>Menunggu ACC</span>
        </span>
      )}

      {!u.is_deleted && u.role === 'pencari' && u.partner_rejected_at && (
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--jk-danger-fill)]/30 bg-[var(--jk-danger-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--jk-danger-text)]">
          <FiSlash className="h-3 w-3" aria-hidden="true" />
          <span>Pengajuan Ditolak</span>
        </span>
      )}
    </div>
  );

  const renderUserActions = (u, fullWidth = false) => {
    const isBusy = actionLoadingId === u.id;

    if (u.is_deleted) {
      return (
        <span className="jk-tabular inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--jk-muted)]">
          <FiUserX className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Nonaktif {formatDate(u.deleted_at)}</span>
        </span>
      );
    }

    if (u.role === 'admin') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--jk-muted)]">
          <FiShield className="h-3.5 w-3.5 text-[var(--jk-wood-500)]" aria-hidden="true" />
          <span>Akun Sistem</span>
        </span>
      );
    }

    const isPendingOwner = u.role === 'pemilik' && !u.is_approved;
    const isApprovedOwner = u.role === 'pemilik' && u.is_approved;

    return (
      <div className={`flex flex-wrap items-center gap-1.5 ${fullWidth ? 'w-full' : 'justify-end'}`}>
        {isPendingOwner && (
          <>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setConfirmState({ mode: 'approve', user: u })}
              className={`min-h-10 rounded-[10px] bg-[var(--jk-sage-600)] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[var(--jk-sage-700)] disabled:opacity-50 ${
                fullWidth ? 'flex-1' : ''
              }`}
            >
              {isBusy ? 'Memproses...' : 'Setujui'}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setConfirmState({ mode: 'reject', user: u })}
              className={`min-h-10 rounded-[10px] border border-[var(--jk-warn-fill)]/45 bg-[var(--jk-warn-bg)] px-3 py-1.5 text-xs font-bold text-[var(--jk-warn-text)] transition-colors hover:opacity-90 disabled:opacity-50 ${
                fullWidth ? 'flex-1' : ''
              }`}
            >
              Tolak
            </button>
          </>
        )}

        {isApprovedOwner && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setConfirmState({ mode: 'revoke', user: u })}
            className={`min-h-10 rounded-[10px] border border-[var(--jk-warn-fill)]/40 bg-[var(--jk-warn-bg)] px-3 py-1.5 text-xs font-bold text-[var(--jk-warn-text)] transition-colors hover:opacity-90 disabled:opacity-50 ${
              fullWidth ? 'flex-1' : ''
            }`}
          >
            {isBusy ? 'Memproses...' : 'Batalkan'}
          </button>
        )}

        <button
          type="button"
          disabled={isBusy}
          onClick={() => setConfirmState({ mode: 'delete', user: u })}
          aria-label={`Hapus akun ${u.name || u.email}`}
          className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-[10px] border border-[var(--jk-danger-fill)]/45 bg-[var(--jk-danger-bg)] px-3 py-1.5 text-xs font-bold text-[var(--jk-danger-text)] transition-colors hover:bg-[var(--jk-danger-fill)] hover:text-white disabled:opacity-50 ${
            fullWidth && !isPendingOwner && !isApprovedOwner ? 'w-full' : ''
          }`}
        >
          <FiTrash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Hapus</span>
        </button>
      </div>
    );
  };

  const modalCopy = (() => {
    if (!confirmState) return null;
    const { mode, user: targetUser } = confirmState;
    const displayName = targetUser.name || targetUser.email;

    if (mode === 'approve') {
      return {
        title: 'Setujui Pengajuan Pemilik',
        tone: 'success',
        confirmLabel: 'Ya, Setujui Pemilik',
        confirmClass: 'jk-btn-primary text-xs sm:text-sm',
        body: (
          <p>
            Yakin ingin menyetujui pengajuan pemilik{' '}
            <strong className="font-bold text-[var(--jk-ink)]">{displayName}</strong>? Akun akan
            berperan penuh sebagai Pemilik Kos dan dapat mulai mendaftarkan serta mengelola properti
            di JeJakos.
          </p>
        ),
      };
    }

    if (mode === 'revoke') {
      return {
        title: 'Batalkan Persetujuan Pemilik',
        tone: 'warn',
        confirmLabel: 'Ya, Batalkan',
        confirmClass:
          'inline-flex min-h-11 items-center rounded-[12px] bg-[var(--jk-warn-fill)] px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 sm:text-sm',
        body: (
          <p>
            Yakin ingin membatalkan persetujuan akun pemilik{' '}
            <strong className="font-bold text-[var(--jk-ink)]">{displayName}</strong>? Akun kembali
            ke antrean verifikasi dan tidak dapat mempublikasikan kos baru sebelum disetujui ulang.
          </p>
        ),
      };
    }

    if (mode === 'reject') {
      return {
        title: 'Tolak Pengajuan Pemilik',
        tone: 'warn',
        confirmLabel: 'Ya, Tolak Pengajuan',
        confirmClass:
          'inline-flex min-h-11 items-center rounded-[12px] bg-[var(--jk-warn-fill)] px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 sm:text-sm',
        body: (
          <p>
            Yakin ingin menolak pengajuan pemilik dari{' '}
            <strong className="font-bold text-[var(--jk-ink)]">{displayName}</strong>? Pengajuan
            akan dikeluarkan dari antrean verifikasi dan akun tetap aktif sebagai{' '}
            <strong className="font-bold text-[var(--jk-ink)]">Pencari Kos</strong>.
          </p>
        ),
      };
    }

    return {
      title: 'Hapus / Nonaktifkan Pengguna',
      tone: 'danger',
      confirmLabel: 'Ya, Hapus Pengguna',
      confirmClass:
        'inline-flex min-h-11 items-center gap-1.5 rounded-[12px] bg-[var(--jk-danger-fill)] px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 sm:text-sm',
      body: (
        <div className="space-y-2">
          <p>
            Yakin ingin menghapus / menonaktifkan akun{' '}
            <strong className="font-bold text-[var(--jk-ink)]">{displayName}</strong>?
          </p>
          <ul className="list-disc space-y-1 pl-4 text-xs">
            <li>Akun tidak dapat lagi masuk atau mengakses layanan JeJakos.</li>
            <li>
              <strong>Seluruh riwayat pemesanan dan pembayaran tetap tersimpan</strong> untuk rekam
              jejak transaksi.
            </li>
            {targetUser.role === 'pemilik' && (
              <li>
                <strong>Seluruh kos milik pemilik ini akan dinonaktifkan</strong> dan pemesanan baru
                terhadap kos tersebut tidak dapat diajukan.
              </li>
            )}
          </ul>
        </div>
      ),
    };
  })();

  return (
    <div className="flex-1 bg-[var(--jk-cream-50)] py-7 sm:py-8">
      <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
        {/* Header + Pending Queue Quick Jump */}
        <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="jk-label text-[var(--jk-sage-700)]">Manajemen pengguna</p>
            <h1 className="jk-display mt-1 text-[clamp(1.6rem,2vw+0.8rem,2.2rem)] font-semibold leading-tight text-[var(--jk-ink)]">
              Kelola Pengguna &amp; Verifikasi
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[var(--jk-muted)]">
              Kelompokkan akun berdasarkan peran dan verifikasi, setujui atau tolak calon pemilik, serta nonaktifkan akun bermasalah tanpa menghapus riwayat transaksi.
            </p>
          </div>

          {summary.pendingOwners > 0 && segment !== 'pending_owner' && (
            <button
              type="button"
              onClick={() => {
                setSegment('pending_owner');
                setPage(1);
              }}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-[12px] border border-[var(--jk-warn-fill)]/45 bg-[var(--jk-warn-bg)] px-4 py-2 text-xs font-bold text-[var(--jk-warn-text)] transition-colors hover:opacity-90 lg:self-auto"
            >
              <FiClock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="jk-tabular">
                {summary.pendingOwners} Calon Pemilik Menunggu ACC
              </span>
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

        {/* Role & Verification KPI Strip */}
        <section
          aria-label="Ringkasan pengguna berdasarkan peran"
          className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        >
          <button
            type="button"
            onClick={() => {
              setSegment('all');
              setPage(1);
            }}
            className={`jk-card jk-card-interactive p-4 text-left ${
              segment === 'all' ? 'border-[var(--jk-sage-600)] bg-[var(--jk-sage-50)]' : ''
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
              <span>Pengguna Aktif</span>
              <FiUsers className="h-4 w-4 text-[var(--jk-sage-600)]" aria-hidden="true" />
            </div>
            <p className="jk-tabular mt-1.5 text-2xl font-extrabold text-[var(--jk-ink)]">
              {summary.totalActive}
            </p>
            <p className="jk-tabular mt-0.5 text-xs text-[var(--jk-muted)]">
              {summary.verifiedEmailCount} email terverifikasi
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setSegment('pending_owner');
              setPage(1);
            }}
            className={`jk-card jk-card-interactive p-4 text-left ${
              segment === 'pending_owner'
                ? 'border-[var(--jk-warn-fill)] bg-[var(--jk-warn-bg)]'
                : summary.pendingOwners > 0
                  ? 'border-[var(--jk-warn-fill)]/45 bg-[var(--jk-warn-bg)]/60'
                  : ''
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--jk-warn-text)]">
              <span>Calon Pemilik</span>
              <FiClock className="h-4 w-4 text-[var(--jk-warn-text)]" aria-hidden="true" />
            </div>
            <p className="jk-tabular mt-1.5 text-2xl font-extrabold text-[var(--jk-ink)]">
              {summary.pendingOwners}
            </p>
            <p className="mt-0.5 text-xs text-[var(--jk-muted)]">
              {summary.pendingOwners > 0 ? 'Perlu verifikasi admin' : 'Tidak ada antrean'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setSegment('approved_owner');
              setPage(1);
            }}
            className={`jk-card jk-card-interactive p-4 text-left ${
              segment === 'approved_owner'
                ? 'border-[var(--jk-sage-600)] bg-[var(--jk-sage-100)]'
                : ''
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--jk-sage-700)]">
              <span>Pemilik Kos</span>
              <FiHome className="h-4 w-4 text-[var(--jk-sage-700)]" aria-hidden="true" />
            </div>
            <p className="jk-tabular mt-1.5 text-2xl font-extrabold text-[var(--jk-ink)]">
              {summary.approvedOwners}
            </p>
            <p className="mt-0.5 text-xs text-[var(--jk-muted)]">Mitra disetujui admin</p>
          </button>

          <button
            type="button"
            onClick={() => {
              setSegment('pencari');
              setPage(1);
            }}
            className={`jk-card jk-card-interactive p-4 text-left ${
              segment === 'pencari'
                ? 'border-[var(--jk-wood-500)] bg-[var(--jk-cream-200)]'
                : ''
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--jk-wood-600)]">
              <span>Pencari Kos</span>
              <FiUser className="h-4 w-4 text-[var(--jk-wood-600)]" aria-hidden="true" />
            </div>
            <p className="jk-tabular mt-1.5 text-2xl font-extrabold text-[var(--jk-ink)]">
              {summary.pencariCount}
            </p>
            <p className="jk-tabular mt-0.5 text-xs text-[var(--jk-muted)]">
              {summary.deletedCount} akun dinonaktifkan
            </p>
          </button>
        </section>

        {/* Flexible Role Tabs + Verification & Search Controls */}
        <div className="jk-card space-y-4 p-4">
          <div className="border-b border-[var(--jk-cream-300)] pb-3">
            <div
              role="tablist"
              aria-label="Filter peran dan status akun pengguna"
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {ROLE_SEGMENTS.map((tab) => {
                const isActive = segment === tab.id;
                const count = summary[tab.countKey] ?? 0;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setSegment(tab.id);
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
                        layoutId="admin-users-role-segment"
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

          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1 sm:max-w-sm">
                <label htmlFor={`${idPrefix}-search`} className="sr-only">
                  Cari nama, email, atau nomor HP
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
                  placeholder="Cari nama, email, atau nomor HP..."
                  className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] py-2 pl-10 pr-3.5 text-xs font-medium text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)] sm:text-sm"
                />
              </div>

              <div>
                <label htmlFor={`${idPrefix}-verified`} className="sr-only">
                  Filter verifikasi email
                </label>
                <select
                  id={`${idPrefix}-verified`}
                  value={verifiedFilter}
                  onChange={(e) => {
                    setVerifiedFilter(e.target.value);
                    setPage(1);
                  }}
                  className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-2 text-xs font-semibold text-[var(--jk-ink)] sm:w-auto"
                >
                  <option value="">Semua Verifikasi Email</option>
                  <option value="true">Email Terverifikasi ({summary.verifiedEmailCount})</option>
                  <option value="false">Belum Verifikasi ({summary.unverifiedEmailCount})</option>
                </select>
              </div>

              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] px-3 py-2 text-xs font-bold text-[var(--jk-ink)] hover:bg-[var(--jk-sage-50)]"
                >
                  <FiRotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 md:justify-end">
              <span className="jk-tabular text-xs font-semibold text-[var(--jk-muted)]">
                Menampilkan {users.length} dari {total} akun
              </span>

              <div
                role="group"
                aria-label="Mode tampilan daftar pengguna"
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
              <span className="sr-only">Memuat daftar pengguna...</span>
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  aria-hidden="true"
                  className="h-16 animate-pulse rounded-[12px] bg-[var(--jk-cream-200)]"
                />
              ))}
            </div>
          ) : users.length === 0 ? (
            <div className="py-16 text-center">
              <FiUser className="mx-auto mb-2 h-8 w-8 text-[var(--jk-sage-600)]" aria-hidden="true" />
              <p className="text-sm font-bold text-[var(--jk-ink)]">Tidak ada pengguna ditemukan</p>
              <p className="mt-0.5 text-xs text-[var(--jk-muted)]">
                Coba ubah tab peran, filter verifikasi, atau kata kunci pencarian.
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
                        <th className="px-4 py-3">Pengguna</th>
                        <th className="px-4 py-3">Peran</th>
                        <th className="px-4 py-3">Verifikasi</th>
                        <th className="px-4 py-3">Kontak</th>
                        <th className="px-4 py-3">Terdaftar</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--jk-cream-300)]">
                      {users.map((u) => (
                        <tr
                          key={u.id}
                          className={`hover:bg-[var(--jk-sage-50)] ${
                            u.is_deleted ? 'bg-[var(--jk-cream-100)]/60 opacity-80' : ''
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <UserThumb
                                src={u.photo_url ? getPhotoUrl(u.photo_url) : null}
                                name={u.name || u.email}
                                dimmed={u.is_deleted}
                              />
                              <div className="min-w-0">
                                <p
                                  className={`truncate font-bold ${
                                    u.is_deleted
                                      ? 'text-[var(--jk-muted)] line-through'
                                      : 'text-[var(--jk-ink)]'
                                  }`}
                                >
                                  {u.name || 'Tanpa Nama'}
                                </p>
                                <p className="truncate text-[11px] text-[var(--jk-muted)]">
                                  {u.email}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">{renderRoleBadge(u)}</td>
                          <td className="px-4 py-3">{renderVerificationPills(u)}</td>
                          <td className="jk-tabular whitespace-nowrap px-4 py-3 font-medium text-[var(--jk-ink-body)]">
                            {u.phone || '-'}
                          </td>
                          <td className="jk-tabular whitespace-nowrap px-4 py-3 text-[var(--jk-muted)]">
                            {formatDate(u.created_at)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            {renderUserActions(u)}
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
                  {users.map((u) => (
                    <article
                      key={u.id}
                      className={`flex flex-col justify-between gap-4 rounded-[16px] border p-4 transition-colors ${
                        u.is_deleted
                          ? 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)]/70 opacity-85'
                          : u.role === 'pemilik' && !u.is_approved
                            ? 'border-[var(--jk-warn-fill)]/45 bg-[var(--jk-warn-bg)]/30'
                            : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] hover:border-[var(--jk-sage-border)]'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start gap-3">
                          <UserThumb
                            src={u.photo_url ? getPhotoUrl(u.photo_url) : null}
                            name={u.name || u.email}
                            dimmed={u.is_deleted}
                          />
                          <div className="min-w-0 flex-1">
                            <p
                              className={`truncate text-sm font-bold ${
                                u.is_deleted
                                  ? 'text-[var(--jk-muted)] line-through'
                                  : 'text-[var(--jk-ink)]'
                              }`}
                            >
                              {u.name || 'Tanpa Nama'}
                            </p>
                            <div className="mt-1">{renderRoleBadge(u)}</div>
                          </div>
                        </div>

                        <div className="space-y-1.5 rounded-[12px] bg-[var(--jk-cream-100)] p-3 text-xs text-[var(--jk-ink-body)]">
                          <p className="flex items-center gap-2 truncate">
                            <FiMail className="h-3.5 w-3.5 shrink-0 text-[var(--jk-muted)]" aria-hidden="true" />
                            <span className="truncate">{u.email}</span>
                          </p>
                          <p className="jk-tabular flex items-center gap-2">
                            <FiPhone className="h-3.5 w-3.5 shrink-0 text-[var(--jk-muted)]" aria-hidden="true" />
                            <span>{u.phone || 'Belum ada nomor HP'}</span>
                          </p>
                          <p className="jk-tabular text-[11px] text-[var(--jk-muted)]">
                            Bergabung {formatDate(u.created_at)}
                          </p>
                        </div>

                        {renderVerificationPills(u)}
                      </div>

                      <div className="border-t border-[var(--jk-cream-300)] pt-3">
                        {renderUserActions(u, true)}
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {/* Mobile Vertical Cards (< md) */}
              <div className="divide-y divide-[var(--jk-cream-300)] md:hidden">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className={`space-y-3 p-4 ${
                      u.is_deleted ? 'bg-[var(--jk-cream-100)]/60 opacity-85' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <UserThumb
                          src={u.photo_url ? getPhotoUrl(u.photo_url) : null}
                          name={u.name || u.email}
                          dimmed={u.is_deleted}
                        />
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-bold ${
                              u.is_deleted
                                ? 'text-[var(--jk-muted)] line-through'
                                : 'text-[var(--jk-ink)]'
                            }`}
                          >
                            {u.name || 'Tanpa Nama'}
                          </p>
                          <p className="truncate text-xs text-[var(--jk-muted)]">{u.email}</p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {renderRoleBadge(u)}
                      <span className="jk-tabular text-xs text-[var(--jk-muted)]">
                        {u.phone || 'Tanpa nomor HP'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {renderVerificationPills(u)}
                      <span className="jk-tabular text-[11px] text-[var(--jk-muted)]">
                        {formatDate(u.created_at)}
                      </span>
                    </div>

                    <div className="pt-1">{renderUserActions(u, true)}</div>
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

      {/* Action Confirmation Modal */}
      <AnimatedModal
        isOpen={Boolean(confirmState)}
        onClose={() => {
          if (!actionLoadingId) setConfirmState(null);
        }}
        title={modalCopy?.title || 'Konfirmasi Aksi'}
        subtitle={confirmState?.user?.name || confirmState?.user?.email}
        maxWidthClass="max-w-md"
      >
        {confirmState && modalCopy && (
          <div className="space-y-4">
            <div
              className={`flex items-start gap-3 rounded-[12px] border p-4 text-sm leading-relaxed ${
                modalCopy.tone === 'danger'
                  ? 'border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)]'
                  : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink-body)]'
              }`}
            >
              {modalCopy.tone === 'danger' ? (
                <FiTrash2
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--jk-danger-text)]"
                  aria-hidden="true"
                />
              ) : modalCopy.tone === 'warn' ? (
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
              <div>{modalCopy.body}</div>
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
                {actionLoadingId === confirmState.user.id ? 'Memproses...' : modalCopy.confirmLabel}
              </button>
            </div>
          </div>
        )}
      </AnimatedModal>
    </div>
  );
}
