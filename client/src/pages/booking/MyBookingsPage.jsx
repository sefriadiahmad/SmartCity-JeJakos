import { useState, useEffect, useCallback, useMemo, useRef, useLayoutEffect, useId } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  FiClock,
  FiCheckCircle,
  FiHome,
  FiFlag,
  FiXCircle,
  FiSlash,
  FiSearch,
  FiMapPin,
  FiMessageCircle,
  FiCreditCard,
  FiCamera,
  FiCheck,
} from 'react-icons/fi';
import useAuth from '../../hooks/useAuth';
import api from '../../services/api';
import { formatCurrency } from '../../utils/formatCurrency';
import { getPhotoUrl } from '../../utils/imageUrl';
import { Flip, JK_MOTION } from '../../lib/gsap';
import BookingDetailModal from '../../components/booking/BookingDetailModal';

const TABS = [
  { id: 'all', label: 'Semua' },
  { id: 'pending', label: 'Menunggu' },
  { id: 'active', label: 'Aktif' },
  { id: 'completed', label: 'Selesai' },
  { id: 'cancelled', label: 'Batal / Ditolak' },
];

const STATUS_BADGES = {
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

const TIMELINE_STEPS = [
  { id: 'pending', label: 'Diajukan' },
  { id: 'accepted', label: 'Diterima' },
  { id: 'active', label: 'Penghuni Aktif' },
  { id: 'completed', label: 'Selesai' },
];

const STEP_INDEX = { pending: 0, accepted: 1, active: 2, completed: 3 };

function BookingTimeline({ status }) {
  if (status === 'cancelled' || status === 'rejected') {
    return (
      <div className="rounded-[10px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] px-3 py-2 text-xs font-medium text-[var(--jk-muted)]">
        {status === 'rejected'
          ? 'Permohonan sewa ditolak pemilik kos.'
          : 'Permohonan sewa dibatalkan sebelum penempatan kamar.'}
      </div>
    );
  }

  const currentStep = STEP_INDEX[status] ?? 0;

  return (
    <ol
      aria-label="Tahapan status pemesanan"
      className="grid grid-cols-4 gap-2 rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-2.5"
    >
      {TIMELINE_STEPS.map((step, index) => {
        const isDone = index < currentStep;
        const isCurrent = index === currentStep;
        return (
          <li key={step.id} className="flex flex-col items-start gap-1">
            <div className="flex w-full items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                  isDone || isCurrent
                    ? 'bg-[var(--jk-sage-600)] text-white'
                    : 'bg-[var(--jk-cream-200)] text-[var(--jk-muted)]'
                }`}
              >
                {isDone ? <FiCheck className="h-3 w-3" /> : index + 1}
              </span>
              {index < TIMELINE_STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`h-[2px] flex-1 rounded-full ${
                    isDone ? 'bg-[var(--jk-sage-600)]' : 'bg-[var(--jk-cream-300)]'
                  }`}
                />
              )}
            </div>
            <span
              className={`text-[11px] leading-tight ${
                isCurrent
                  ? 'font-bold text-[var(--jk-ink)]'
                  : isDone
                    ? 'font-semibold text-[var(--jk-sage-700)]'
                    : 'font-medium text-[var(--jk-muted)]'
              }`}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function BookingPhoto({ src, alt }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (!showImage) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[var(--jk-sage-100)] text-xs font-semibold text-[var(--jk-muted)]">
        <FiCamera className="mb-1 h-5 w-5 text-[var(--jk-sage-600)]" aria-hidden="true" />
        <span>Foto belum tersedia</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={320}
      height={240}
      loading="lazy"
      onError={() => setFailedSrc(src)}
      className="h-full w-full object-cover"
    />
  );
}

export default function MyBookingsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const searchInputId = useId();
  const listRef = useRef(null);
  const flipStateRef = useRef(null);

  useEffect(() => {
    if (user?.role === 'pemilik') {
      navigate('/dashboard?tab=bookings', { replace: true });
    }
  }, [user, navigate]);

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [chatError, setChatError] = useState('');

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/bookings', { params: { limit: 50 } });
      setBookings(res.data?.bookings || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal memuat daftar pemesanan');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get('/bookings', { params: { limit: 50 } });
        if (active) setBookings(res.data?.bookings || []);
      } catch (err) {
        if (active) setError(err.response?.data?.error || 'Gagal memuat daftar pemesanan');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleTabChange = (nextTab) => {
    if (nextTab === activeTab) return;
    if (!shouldReduceMotion && listRef.current) {
      const items = listRef.current.querySelectorAll('[data-flip-id]');
      if (items.length > 0) flipStateRef.current = Flip.getState(items);
    }
    setActiveTab(nextTab);
  };

  useLayoutEffect(() => {
    if (!flipStateRef.current || shouldReduceMotion) {
      flipStateRef.current = null;
      return;
    }
    const state = flipStateRef.current;
    flipStateRef.current = null;
    Flip.from(state, {
      duration: 0.35,
      ease: 'power2.inOut',
      prune: true,
      clearProps: 'transform',
    });
  }, [activeTab, shouldReduceMotion]);

  const tabCounts = useMemo(() => {
    const counts = { all: bookings.length, pending: 0, active: 0, completed: 0, cancelled: 0 };
    bookings.forEach((b) => {
      if (b.status === 'pending' || b.status === 'accepted') counts.pending += 1;
      else if (b.status === 'active') counts.active += 1;
      else if (b.status === 'completed') counts.completed += 1;
      else if (b.status === 'cancelled' || b.status === 'rejected') counts.cancelled += 1;
    });
    return counts;
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    let list = bookings;
    if (activeTab === 'pending')
      list = list.filter((b) => b.status === 'pending' || b.status === 'accepted');
    else if (activeTab === 'active') list = list.filter((b) => b.status === 'active');
    else if (activeTab === 'completed') list = list.filter((b) => b.status === 'completed');
    else if (activeTab === 'cancelled')
      list = list.filter((b) => b.status === 'cancelled' || b.status === 'rejected');

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (b) =>
          b.kos?.name?.toLowerCase().includes(q) ||
          b.room?.room_number?.toLowerCase().includes(q) ||
          b.kos?.district?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [bookings, activeTab, searchQuery]);

  const handleBookingCancelled = (cancelledId) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === cancelledId ? { ...b, status: 'cancelled' } : b))
    );
  };

  const handleStartChat = async (booking) => {
    setChatError('');
    try {
      const res = await api.post('/conversations', {
        kos_id: booking.kos?.id,
        recipient_id: booking.owner?.id || booking.kos?.owner_id,
      });
      const convId = res.data?.conversation?.id;
      if (convId) navigate(`/conversations?id=${convId}`);
    } catch (err) {
      setChatError(err.response?.data?.error || 'Gagal memulai percakapan dengan pemilik.');
    }
  };

  return (
    <div className="min-w-0 w-full flex-1 bg-[var(--jk-cream-50)] py-7 sm:py-8">
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="jk-label text-[var(--jk-sage-700)]">Riwayat sewa</p>
            <h1 className="jk-display mt-1 text-[clamp(1.6rem,2vw+0.8rem,2.2rem)] font-semibold leading-tight text-[var(--jk-ink)]">
              Pemesanan Saya
            </h1>
            <p className="mt-1 text-sm text-[var(--jk-muted)]">
              Pantau progres permohonan sewa, kamar aktif, dan riwayat hunian kos Anda.
            </p>
          </div>

          <Link to="/dashboard/search" className="jk-btn-primary self-start text-xs sm:self-auto sm:text-sm">
            <FiSearch className="h-4 w-4" aria-hidden="true" />
            <span>Cari Kos Lain</span>
          </Link>
        </div>

        {chatError && (
          <div
            role="alert"
            className="rounded-[12px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-3.5 text-xs font-semibold text-[var(--jk-danger-text)]"
          >
            {chatError}
          </div>
        )}

        {/* Filter Tabs & Search */}
        <div className="flex min-w-0 flex-col justify-between gap-3 border-b border-[var(--jk-cream-300)] pb-3 md:flex-row md:items-center">
          <div
            role="tablist"
            aria-label="Filter status pemesanan"
            className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5 pb-0.5"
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
                  onClick={() => handleTabChange(tab.id)}
                  className={`relative flex min-h-10 shrink-0 items-center gap-1.5 rounded-[10px] px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    isActive
                      ? 'text-white'
                      : 'text-[var(--jk-muted)] hover:bg-[var(--jk-cream-100)] hover:text-[var(--jk-ink)]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="my-bookings-tab"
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
              Cari nama kos atau nomor kamar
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
              placeholder="Cari kos atau kamar..."
              className="min-h-10 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] py-1.5 pl-9 pr-3 text-xs font-medium text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
            />
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div role="status" aria-label="Memuat pemesanan" className="space-y-4">
            <span className="sr-only">Memuat pemesanan...</span>
            {[1, 2, 3].map((n) => (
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
          <div className="space-y-4 rounded-[18px] border border-dashed border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] p-10 text-center sm:p-14">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[14px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]">
              <FiHome className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)]">
                {searchQuery ? 'Tidak Ada Pemesanan yang Cocok' : 'Belum Ada Pemesanan'}
              </h2>
              <p className="mx-auto max-w-sm text-sm leading-relaxed text-[var(--jk-muted)]">
                {searchQuery
                  ? `Tidak ditemukan pemesanan dengan kata kunci "${searchQuery}".`
                  : 'Anda belum memiliki pemesanan kos pada kategori ini. Jelajahi pilihan kos aktif di Jambi.'}
              </p>
            </div>
            <Link to="/dashboard/search" className="jk-btn-primary text-sm">
              Jelajahi Kos di Jambi
            </Link>
          </div>
        ) : (
          <div ref={listRef} className="space-y-4">
            {filteredBookings.map((b) => {
              const badge = STATUS_BADGES[b.status] || {
                label: b.status,
                badgeClass: 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-200)] text-[var(--jk-ink)]',
                icon: FiClock,
              };
              const BadgeIcon = badge.icon;
              const roomPhoto =
                b.room?.primary_photo ||
                b.kos?.primary_photo ||
                b.room?.photos?.[0]?.photo_url;

              const ownerPhone = b.owner?.phone;
              const waUrl = ownerPhone
                ? `https://wa.me/${ownerPhone
                    .replace(/^0/, '62')
                    .replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                    `Halo ${b.owner?.name || 'Bapak/Ibu'}, mengenai pesanan #${b.id} di ${
                      b.kos?.name || ''
                    } via JeJakos.`
                  )}`
                : null;

              return (
                <article
                  key={b.id}
                  data-flip-id={`booking-${b.id}`}
                  className="jk-card space-y-4 p-5"
                >
                  {/* Top row */}
                  <div className="flex flex-col justify-between gap-2 border-b border-[var(--jk-cream-300)] pb-3 sm:flex-row sm:items-center">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="jk-tabular font-extrabold text-[var(--jk-ink)]">
                        ID Pemesanan #{b.id}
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

                  {/* Step progress timeline */}
                  <BookingTimeline status={b.status} />

                  {/* Main Body */}
                  <div className="flex flex-col gap-4 md:flex-row md:items-start">
                    <div className="h-36 w-full shrink-0 overflow-hidden rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-sage-100)] md:h-32 md:w-44">
                      <BookingPhoto
                        src={roomPhoto ? getPhotoUrl(roomPhoto) : null}
                        alt={b.kos?.name || 'Foto kamar kos'}
                      />
                    </div>

                    <div className="w-full min-w-0 flex-1 space-y-2.5">
                      <div>
                        <Link
                          to={`/kos/${b.kos?.id}`}
                          className="jk-display line-clamp-1 text-lg font-semibold text-[var(--jk-ink)] underline-offset-4 hover:text-[var(--jk-wood-500)] hover:underline"
                        >
                          {b.kos?.name}
                        </Link>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--jk-muted)]">
                          <FiMapPin
                            className="h-3.5 w-3.5 shrink-0 text-[var(--jk-wood-500)]"
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            {b.kos?.address}, {b.kos?.district}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                        <div>
                          <span className="text-[var(--jk-muted)]">Unit Kamar: </span>
                          <strong className="font-bold text-[var(--jk-ink)]">
                            {b.room?.room_number || `Kamar #${b.room?.id}`}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[var(--jk-muted)]">Tarif: </span>
                          <strong className="jk-tabular font-extrabold text-[var(--jk-wood-500)]">
                            {formatCurrency(b.room?.price)} / {b.room?.pay_period || 'bulan'}
                          </strong>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-[10px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] px-3 py-2 text-xs text-[var(--jk-ink-body)]">
                        <div>
                          <span className="text-[var(--jk-muted)]">Check-in: </span>
                          <strong className="jk-tabular font-semibold text-[var(--jk-ink)]">
                            {b.check_in_date || '-'}
                          </strong>
                        </div>
                        {b.check_out_date && (
                          <div>
                            <span className="text-[var(--jk-muted)]">Check-out: </span>
                            <strong className="jk-tabular font-semibold text-[var(--jk-ink)]">
                              {b.check_out_date}
                            </strong>
                          </div>
                        )}
                        {b.owner?.name && (
                          <div>
                            <span className="text-[var(--jk-muted)]">Pemilik: </span>
                            <strong className="font-semibold text-[var(--jk-ink)]">
                              {b.owner.name}
                            </strong>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex w-full shrink-0 flex-col gap-2 pt-1 md:w-44 md:pt-0">
                      {b.status === 'accepted' && (
                        <Link to="/invoices" className="jk-btn-primary min-h-10 w-full px-3 py-2 text-xs">
                          <FiCreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Bayar Tagihan</span>
                        </Link>
                      )}

                      <button
                        type="button"
                        onClick={() => setSelectedBooking(b)}
                        className="jk-btn-outline min-h-10 w-full px-3 py-2 text-xs"
                      >
                        Lihat Detail
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStartChat(b)}
                        className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-[10px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] px-3 py-2 text-xs font-bold text-[var(--jk-ink)] hover:bg-[var(--jk-sage-200)]"
                      >
                        <FiMessageCircle className="h-3.5 w-3.5 text-[var(--jk-sage-700)]" aria-hidden="true" />
                        <span>Chat Pemilik</span>
                      </button>

                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-9 w-full items-center justify-center text-xs font-bold text-[var(--jk-sage-700)] underline-offset-4 hover:text-[var(--jk-ink)] hover:underline"
                        >
                          Hubungi via WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <BookingDetailModal
        isOpen={Boolean(selectedBooking)}
        onClose={() => setSelectedBooking(null)}
        booking={selectedBooking}
        onBookingCancelled={handleBookingCancelled}
      />
    </div>
  );
}
