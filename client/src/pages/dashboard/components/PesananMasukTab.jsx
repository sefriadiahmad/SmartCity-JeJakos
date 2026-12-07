import { useState, useEffect, useCallback, useMemo, useId } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  FiClock,
  FiCheckCircle,
  FiHome,
  FiFlag,
  FiXCircle,
  FiSlash,
  FiCheck,
  FiAlertTriangle,
  FiInfo,
  FiX,
  FiSearch,
  FiClipboard,
  FiMapPin,
  FiMessageCircle,
} from 'react-icons/fi';
import api from '../../../services/api';
import { formatCurrency } from '../../../utils/formatCurrency';
import { getPhotoUrl } from '../../../utils/imageUrl';
import { JK_MOTION } from '../../../lib/gsap';
import AnimatedModal from '../../../components/common/AnimatedModal';

const TABS = [
  { id: 'pending', label: 'Menunggu Konfirmasi' },
  { id: 'accepted', label: 'Diterima' },
  { id: 'active', label: 'Penghuni Aktif' },
  { id: 'rejected_cancelled', label: 'Ditolak / Batal' },
  { id: 'completed', label: 'Selesai' },
  { id: 'all', label: 'Semua' },
];

const STATUS_CONFIG = {
  pending: {
    label: 'Menunggu Konfirmasi',
    badgeClass: 'border-[var(--jk-warn-fill)]/35 bg-[var(--jk-warn-bg)] text-[var(--jk-warn-text)]',
    icon: FiClock,
  },
  accepted: {
    label: 'Diterima',
    badgeClass: 'border-[var(--jk-info-fill)]/35 bg-[var(--jk-info-bg)] text-[var(--jk-info-text)]',
    icon: FiCheckCircle,
  },
  active: {
    label: 'Penghuni Aktif',
    badgeClass: 'border-[var(--jk-success-text)]/25 bg-[var(--jk-success-bg)] text-[var(--jk-success-text)]',
    icon: FiHome,
  },
  completed: {
    label: 'Selesai',
    badgeClass: 'border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]',
    icon: FiFlag,
  },
  rejected: {
    label: 'Ditolak',
    badgeClass: 'border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)]',
    icon: FiXCircle,
  },
  cancelled: {
    label: 'Dibatalkan',
    badgeClass: 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-200)] text-[var(--jk-muted)]',
    icon: FiSlash,
  },
};

function TenantAvatar({ src, name }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (!showImage) {
    return (
      <div
        aria-hidden="true"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] text-sm font-bold text-[var(--jk-sage-700)]"
      >
        {(name || 'P')[0].toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name || 'Calon penghuni'}
      width={44}
      height={44}
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className="h-11 w-11 shrink-0 rounded-full border border-[var(--jk-sage-border)] object-cover"
    />
  );
}

export default function PesananMasukTab({ onStatsUpdated }) {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const searchInputId = useId();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('pending');
  const [searchQuery, setSearchQuery] = useState('');

  const [rejectingBooking, setRejectingBooking] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [completingBooking, setCompletingBooking] = useState(null);
  const [processingId, setProcessingId] = useState(null);
  const [actionFeedback, setActionFeedback] = useState(null);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/bookings', { params: { limit: 100 } });
      const data = res.data?.bookings || [];
      setBookings(data);
      if (onStatsUpdated) onStatsUpdated(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal memuat pesanan masuk');
    } finally {
      setLoading(false);
    }
  }, [onStatsUpdated]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get('/bookings', { params: { limit: 100 } });
        const data = res.data?.bookings || [];
        if (active) {
          setBookings(data);
          if (onStatsUpdated) onStatsUpdated(data);
        }
      } catch (err) {
        if (active) setError(err.response?.data?.error || 'Gagal memuat pesanan masuk');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [onStatsUpdated]);

  const tabCounts = useMemo(() => {
    const counts = {
      all: bookings.length,
      pending: 0,
      accepted: 0,
      active: 0,
      rejected_cancelled: 0,
      completed: 0,
    };
    bookings.forEach((b) => {
      if (b.status === 'pending') counts.pending += 1;
      else if (b.status === 'accepted') counts.accepted += 1;
      else if (b.status === 'active') counts.active += 1;
      else if (b.status === 'rejected' || b.status === 'cancelled') counts.rejected_cancelled += 1;
      else if (b.status === 'completed') counts.completed += 1;
    });
    return counts;
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    let list = bookings;
    if (activeTab === 'pending') list = list.filter((b) => b.status === 'pending');
    else if (activeTab === 'accepted') list = list.filter((b) => b.status === 'accepted');
    else if (activeTab === 'active') list = list.filter((b) => b.status === 'active');
    else if (activeTab === 'rejected_cancelled')
      list = list.filter((b) => b.status === 'rejected' || b.status === 'cancelled');
    else if (activeTab === 'completed') list = list.filter((b) => b.status === 'completed');

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (b) =>
          b.tenant?.name?.toLowerCase().includes(q) ||
          b.tenant?.phone?.includes(q) ||
          b.kos?.name?.toLowerCase().includes(q) ||
          b.room?.room_number?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [bookings, activeTab, searchQuery]);

  const handleAcceptBooking = async (booking) => {
    setProcessingId(booking.id);
    setActionFeedback(null);
    try {
      const res = await api.put(`/bookings/${booking.id}/status`, {
        status: 'accepted',
        notes: 'Pemesanan diterima oleh pemilik kos',
      });
      const updated = res.data?.booking;
      setBookings((prev) =>
        prev.map((b) => (b.id === booking.id ? updated || { ...b, status: 'accepted' } : b))
      );
      setActionFeedback({
        type: 'success',
        text: `Pesanan #${booking.id} dari ${booking.tenant?.name || 'Calon Penghuni'} berhasil diterima. Tagihan sewa pertama otomatis tercatat di menu Tagihan.`,
      });
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: err.response?.data?.error || 'Gagal menerima pemesanan.',
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleOpenReject = (booking) => {
    setRejectingBooking(booking);
    setRejectReason('Kamar sudah terisi atau tidak tersedia');
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectingBooking) return;
    setProcessingId(rejectingBooking.id);
    setActionFeedback(null);
    try {
      const res = await api.put(`/bookings/${rejectingBooking.id}/status`, {
        status: 'rejected',
        notes: rejectReason.trim() || 'Pemesanan ditolak oleh pemilik',
      });
      const updated = res.data?.booking;
      setBookings((prev) =>
        prev.map((b) =>
          b.id === rejectingBooking.id
            ? updated || { ...b, status: 'rejected', notes: rejectReason }
            : b
        )
      );
      setActionFeedback({
        type: 'info',
        text: `Pesanan #${rejectingBooking.id} dari ${rejectingBooking.tenant?.name || 'Calon Penghuni'} telah ditolak.`,
      });
      setRejectingBooking(null);
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: err.response?.data?.error || 'Gagal menolak pemesanan.',
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleActivateBooking = async (booking) => {
    setProcessingId(booking.id);
    setActionFeedback(null);
    try {
      const res = await api.put(`/bookings/${booking.id}/status`, {
        status: 'active',
        notes: 'Penghuni aktif dikonfirmasi oleh pemilik',
      });
      const updated = res.data?.booking;
      setBookings((prev) =>
        prev.map((b) => (b.id === booking.id ? updated || { ...b, status: 'active' } : b))
      );
      setActionFeedback({
        type: 'success',
        text: `Penghuni #${booking.id} (${booking.tenant?.name || 'Penyewa'}) kini berstatus aktif dan ketersediaan kamar otomatis diperbarui.`,
      });
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: err.response?.data?.error || 'Gagal mengaktifkan status penghuni.',
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmComplete = async () => {
    if (!completingBooking) return;
    setProcessingId(completingBooking.id);
    setActionFeedback(null);
    try {
      const res = await api.put(`/bookings/${completingBooking.id}/status`, {
        status: 'completed',
        notes: 'Masa sewa selesai (check-out)',
      });
      const updated = res.data?.booking;
      setBookings((prev) =>
        prev.map((b) =>
          b.id === completingBooking.id ? updated || { ...b, status: 'completed' } : b
        )
      );
      setActionFeedback({
        type: 'success',
        text: `Masa sewa #${completingBooking.id} telah diselesaikan. Kamar otomatis kembali tersedia.`,
      });
      setCompletingBooking(null);
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: err.response?.data?.error || 'Gagal menyelesaikan masa sewa.',
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleStartChat = async (booking) => {
    try {
      const res = await api.post('/conversations', {
        kos_id: booking.kos?.id,
        recipient_id: booking.tenant?.id,
      });
      const convId = res.data?.conversation?.id;
      if (convId) navigate(`/conversations?id=${convId}`);
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: err.response?.data?.error || 'Gagal memulai percakapan.',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Overview Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-[14px] border border-[var(--jk-warn-fill)]/35 bg-[var(--jk-warn-bg)] p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-warn-text)]">
            Menunggu Persetujuan
          </p>
          <p className="jk-tabular mt-1 text-2xl font-extrabold text-[var(--jk-warn-text)]">
            {tabCounts.pending}
          </p>
          <p className="mt-0.5 text-xs text-[var(--jk-warn-text)]/85">Perlu terima / tolak</p>
        </div>

        <div className="rounded-[14px] border border-[var(--jk-info-fill)]/30 bg-[var(--jk-info-bg)] p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-info-text)]">
            Pesanan Diterima
          </p>
          <p className="jk-tabular mt-1 text-2xl font-extrabold text-[var(--jk-info-text)]">
            {tabCounts.accepted}
          </p>
          <p className="mt-0.5 text-xs text-[var(--jk-info-text)]/85">Menunggu bayar / masuk</p>
        </div>

        <div className="rounded-[14px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-sage-700)]">
            Penghuni Aktif
          </p>
          <p className="jk-tabular mt-1 text-2xl font-extrabold text-[var(--jk-sage-700)]">
            {tabCounts.active}
          </p>
          <p className="mt-0.5 text-xs text-[var(--jk-sage-700)]">Sedang menempati kamar</p>
        </div>

        <div className="jk-card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
            Total Riwayat
          </p>
          <p className="jk-tabular mt-1 text-2xl font-extrabold text-[var(--jk-ink)]">
            {tabCounts.all}
          </p>
          <p className="mt-0.5 text-xs text-[var(--jk-muted)]">Seluruh pesanan masuk</p>
        </div>
      </div>

      {/* Action Feedback */}
      {actionFeedback && (
        <div
          role={actionFeedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center justify-between gap-3 rounded-[14px] border p-4 text-xs font-semibold ${
            actionFeedback.type === 'success'
              ? 'border-[var(--jk-success-text)]/25 bg-[var(--jk-success-bg)] text-[var(--jk-success-text)]'
              : actionFeedback.type === 'error'
                ? 'border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)]'
                : 'border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] text-[var(--jk-ink)]'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {actionFeedback.type === 'success' ? (
              <FiCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : actionFeedback.type === 'error' ? (
              <FiAlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <FiInfo className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="break-words">{actionFeedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            aria-label="Tutup pesan status"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-black/5"
          >
            <FiX className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Filter Tabs + Search */}
      <div className="flex flex-col justify-between gap-3 border-b border-[var(--jk-cream-300)] pb-3 md:flex-row md:items-center">
        <div
          role="tablist"
          aria-label="Filter status pesanan masuk"
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {TABS.map((tab) => {
            const count = tabCounts[tab.id] || 0;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex min-h-10 shrink-0 items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs font-bold transition-colors ${
                  isActive
                    ? 'text-white'
                    : 'text-[var(--jk-muted)] hover:bg-[var(--jk-cream-100)] hover:text-[var(--jk-ink)]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="pesanan-filter-tab"
                    transition={shouldReduceMotion ? { duration: 0 } : JK_MOTION.springSnappy}
                    className="absolute inset-0 rounded-[10px] bg-[var(--jk-sage-600)]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
                <span
                  className={`jk-tabular relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                    isActive
                      ? 'bg-[var(--jk-sage-700)] text-white'
                      : 'bg-[var(--jk-cream-200)] text-[var(--jk-ink)]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-64">
          <label htmlFor={searchInputId} className="sr-only">
            Cari nama penyewa, kamar, atau nomor HP
          </label>
          <FiSearch
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--jk-muted)]"
            aria-hidden="true"
          />
          <input
            id={searchInputId}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, kamar, no HP..."
            className="min-h-10 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] py-1.5 pl-9 pr-3 text-xs font-medium text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
          />
        </div>
      </div>

      {/* Bookings List */}
      {loading ? (
        <div role="status" aria-label="Memuat pesanan masuk" className="space-y-4">
          <span className="sr-only">Memuat pesanan masuk...</span>
          {[1, 2].map((n) => (
            <div
              key={n}
              aria-hidden="true"
              className="h-44 animate-pulse rounded-[16px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-200)]"
            />
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="space-y-3 rounded-[16px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-8 text-center"
        >
          <p className="text-sm font-semibold text-[var(--jk-danger-text)]">{error}</p>
          <button type="button" onClick={fetchBookings} className="jk-btn-primary text-xs">
            Coba Lagi
          </button>
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="space-y-3 rounded-[18px] border border-dashed border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] p-10 text-center">
          <FiClipboard className="mx-auto h-8 w-8 text-[var(--jk-sage-600)]" aria-hidden="true" />
          <h3 className="jk-display text-lg font-semibold text-[var(--jk-ink)]">
            {searchQuery ? 'Pencarian Tidak Ditemukan' : 'Tidak Ada Pesanan di Tab Ini'}
          </h3>
          <p className="mx-auto max-w-sm text-xs text-[var(--jk-muted)]">
            {searchQuery
              ? `Tidak ada pesanan cocok dengan "${searchQuery}".`
              : 'Belum ada pesanan masuk dengan status ini dari calon penghuni.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBookings.map((b) => {
            const badge = STATUS_CONFIG[b.status] || {
              label: b.status,
              badgeClass: 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-200)] text-[var(--jk-ink)]',
              icon: FiClock,
            };
            const BadgeIcon = badge.icon;
            const isProcessing = processingId === b.id;

            const waUrl = b.tenant?.phone
              ? `https://wa.me/${b.tenant.phone
                  .replace(/^0/, '62')
                  .replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                  `Halo ${b.tenant.name || 'Calon Penghuni'}, mengenai pemesanan kamar ${
                    b.room?.room_number || ''
                  } di ${b.kos?.name || ''} via JeJakos.`
                )}`
              : null;

            return (
              <article key={b.id} className="jk-card space-y-4 p-5 text-left">
                {/* Header */}
                <div className="flex flex-col justify-between gap-2 border-b border-[var(--jk-cream-300)] pb-3 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="jk-tabular font-extrabold text-[var(--jk-ink)]">
                      Pesanan #{b.id}
                    </span>
                    <span aria-hidden="true" className="text-[var(--jk-cream-border)]">
                      /
                    </span>
                    <span className="text-[var(--jk-muted)]">
                      Diajukan{' '}
                      {new Date(b.created_at).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 self-start rounded-full border px-3 py-1 text-xs font-bold sm:self-auto ${badge.badgeClass}`}
                  >
                    <BadgeIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{badge.label}</span>
                  </span>
                </div>

                {/* 3-Column Body */}
                <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-3">
                  {/* Tenant */}
                  <div className="space-y-2.5">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
                      Calon Penghuni
                    </span>
                    <div className="flex items-start gap-3">
                      <TenantAvatar
                        src={b.tenant?.photo_url ? getPhotoUrl(b.tenant.photo_url) : null}
                        name={b.tenant?.name}
                      />
                      <div className="min-w-0 flex-1 text-xs">
                        <p className="truncate text-sm font-bold text-[var(--jk-ink)]">
                          {b.tenant?.name || 'Pencari Kos'}
                        </p>
                        <p className="jk-tabular mt-0.5 truncate text-[var(--jk-ink-body)]">
                          {b.tenant?.phone || 'No. HP belum diisi'}
                        </p>
                        <p className="truncate text-[var(--jk-muted)]">{b.tenant?.email}</p>
                      </div>
                    </div>

                    {b.notes && (
                      <div className="rounded-[10px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-3 text-xs text-[var(--jk-ink-body)]">
                        <span className="block text-[11px] font-bold text-[var(--jk-ink)]">
                          Pesan Pemesan:
                        </span>
                        <p className="mt-0.5 italic">&ldquo;{b.notes}&rdquo;</p>
                      </div>
                    )}
                  </div>

                  {/* Property & Room */}
                  <div className="space-y-2 text-xs">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
                      Kamar &amp; Kos
                    </span>
                    <div>
                      <p className="line-clamp-1 text-sm font-bold text-[var(--jk-ink)]">
                        {b.kos?.name}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-[var(--jk-muted)]">
                        <FiMapPin
                          className="h-3.5 w-3.5 shrink-0 text-[var(--jk-wood-500)]"
                          aria-hidden="true"
                        />
                        <span className="truncate">{b.kos?.address}</span>
                      </p>
                    </div>

                    <div className="space-y-1.5 rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-3">
                      <div className="flex justify-between gap-2">
                        <span className="text-[var(--jk-muted)]">Unit:</span>
                        <span className="font-bold text-[var(--jk-sage-700)]">
                          {b.room?.room_number || `Kamar #${b.room?.id}`}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[var(--jk-muted)]">Tarif Sewa:</span>
                        <span className="jk-tabular font-extrabold text-[var(--jk-wood-500)]">
                          {formatCurrency(b.room?.price)} / {b.room?.pay_period || 'bulan'}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2 border-t border-[var(--jk-cream-300)] pt-1.5">
                        <span className="text-[var(--jk-muted)]">Rencana Masuk:</span>
                        <span className="jk-tabular font-semibold text-[var(--jk-ink)]">
                          {b.check_in_date || '-'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="space-y-2.5 md:pl-2">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
                      Tindakan Pemilik
                    </span>

                    {b.status === 'pending' && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isProcessing}
                            onClick={() => handleAcceptBooking(b)}
                            className="jk-btn-primary min-h-10 flex-1 px-3 py-2 text-xs"
                          >
                            <FiCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isProcessing ? 'Memproses...' : 'Terima Pesanan'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={isProcessing}
                            onClick={() => handleOpenReject(b)}
                            className="min-h-10 rounded-[10px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] px-3 py-2 text-xs font-bold text-[var(--jk-danger-text)] transition-colors hover:opacity-90 disabled:opacity-50"
                          >
                            Tolak
                          </button>
                        </div>
                        <p className="text-[11px] leading-snug text-[var(--jk-muted)]">
                          Menerima pesanan akan menerbitkan tagihan pertama untuk calon penghuni.
                        </p>
                      </div>
                    )}

                    {b.status === 'accepted' && (
                      <div className="space-y-2">
                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => handleActivateBooking(b)}
                          className="jk-btn-primary min-h-10 w-full px-3 py-2 text-xs"
                        >
                          <FiHome className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isProcessing ? 'Memproses...' : 'Catat Penghuni Aktif'}</span>
                        </button>
                        <p className="text-[11px] leading-snug text-[var(--jk-muted)]">
                          Klik setelah penghuni membayar atau check-in untuk menandai kamar terisi.
                        </p>
                      </div>
                    )}

                    {b.status === 'active' && (
                      <div className="space-y-2">
                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => setCompletingBooking(b)}
                          className="jk-btn-outline min-h-10 w-full px-3 py-2 text-xs"
                        >
                          <FiFlag className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isProcessing ? 'Memproses...' : 'Selesaikan Masa Sewa'}</span>
                        </button>
                        <p className="text-[11px] leading-snug text-[var(--jk-muted)]">
                          Menandai sewa selesai dan otomatis mengembalikan status kamar menjadi tersedia.
                        </p>
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleStartChat(b)}
                        className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] px-3 py-1.5 text-xs font-bold text-[var(--jk-ink)] hover:bg-[var(--jk-sage-200)]"
                      >
                        <FiMessageCircle className="h-3.5 w-3.5 text-[var(--jk-sage-700)]" aria-hidden="true" />
                        <span>Chat</span>
                      </button>

                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-10 flex-1 items-center justify-center rounded-[10px] bg-[var(--jk-sage-600)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--jk-sage-700)]"
                        >
                          WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Reject Reason Modal */}
      <AnimatedModal
        isOpen={Boolean(rejectingBooking)}
        onClose={() => setRejectingBooking(null)}
        title={`Tolak Pemesanan #${rejectingBooking?.id || ''}`}
        subtitle={rejectingBooking?.tenant?.name || 'Calon Penghuni'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleConfirmReject} className="space-y-4">
          <p className="text-sm leading-relaxed text-[var(--jk-ink-body)]">
            Anda akan menolak pemesanan dari{' '}
            <strong className="font-bold text-[var(--jk-ink)]">
              {rejectingBooking?.tenant?.name || 'Calon Penghuni'}
            </strong>{' '}
            untuk kamar{' '}
            <strong className="font-bold text-[var(--jk-ink)]">
              {rejectingBooking?.room?.room_number || ''}
            </strong>
            .
          </p>

          <div className="space-y-1.5">
            <label htmlFor="reject_reason" className="block text-xs font-bold text-[var(--jk-ink)]">
              Alasan penolakan (akan dikirim ke calon penghuni)
            </label>
            <textarea
              id="reject_reason"
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Contoh: Kamar sudah terisi atau sedang dalam perbaikan..."
              className="w-full resize-none rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2.5 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[var(--jk-cream-300)] pt-4">
            <button
              type="button"
              onClick={() => setRejectingBooking(null)}
              className="jk-btn-outline text-xs sm:text-sm"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={processingId === rejectingBooking?.id}
              className="inline-flex min-h-11 items-center rounded-[12px] bg-[var(--jk-danger-fill)] px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 sm:text-sm"
            >
              {processingId === rejectingBooking?.id ? 'Memproses...' : 'Konfirmasi Tolak'}
            </button>
          </div>
        </form>
      </AnimatedModal>

      {/* Complete Rental Confirmation Modal */}
      <AnimatedModal
        isOpen={Boolean(completingBooking)}
        onClose={() => setCompletingBooking(null)}
        title="Selesaikan Masa Sewa"
        subtitle={`Pesanan #${completingBooking?.id || ''}`}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-[var(--jk-ink-body)]">
            Konfirmasi masa sewa kamar{' '}
            <strong className="font-bold text-[var(--jk-ink)]">
              {completingBooking?.room?.room_number || ''}
            </strong>{' '}
            untuk{' '}
            <strong className="font-bold text-[var(--jk-ink)]">
              {completingBooking?.tenant?.name || 'penyewa'}
            </strong>{' '}
            telah selesai? Kamar akan otomatis kembali tersedia untuk calon penghuni baru.
          </p>

          <div className="flex items-center justify-end gap-2 border-t border-[var(--jk-cream-300)] pt-4">
            <button
              type="button"
              onClick={() => setCompletingBooking(null)}
              className="jk-btn-outline text-xs sm:text-sm"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={processingId === completingBooking?.id}
              onClick={handleConfirmComplete}
              className="jk-btn-primary text-xs sm:text-sm"
            >
              {processingId === completingBooking?.id ? 'Memproses...' : 'Ya, Selesaikan Sewa'}
            </button>
          </div>
        </div>
      </AnimatedModal>
    </div>
  );
}
