import { useState, useEffect, useCallback, useMemo, useRef, useLayoutEffect, useId } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  FiClock,
  FiAlertTriangle,
  FiCheckCircle,
  FiCheck,
  FiBell,
  FiX,
  FiSearch,
  FiFileText,
  FiMapPin,
  FiCreditCard,
  FiClipboard,
  FiCamera,
} from 'react-icons/fi';
import useAuth from '../../hooks/useAuth';
import api from '../../services/api';
import { socket, connectSocket } from '../../services/socket';
import { formatCurrency } from '../../utils/formatCurrency';
import { getPhotoUrl } from '../../utils/imageUrl';
import { Flip, JK_MOTION } from '../../lib/gsap';
import InvoiceDetailModal from '../../components/invoice/InvoiceDetailModal';
import PaymentModal from '../../components/payment/PaymentModal';

const TABS = [
  { id: 'all', label: 'Semua' },
  { id: 'unpaid', label: 'Belum Dibayar' },
  { id: 'overdue', label: 'Lewat Jatuh Tempo' },
  { id: 'paid', label: 'Lunas' },
];

const STATUS_CONFIG = {
  unpaid: {
    label: 'Belum Dibayar',
    badgeClass: 'border-[var(--jk-warn-fill)]/35 bg-[var(--jk-warn-bg)] text-[var(--jk-warn-text)]',
    icon: FiClock,
  },
  overdue: {
    label: 'Lewat Jatuh Tempo',
    badgeClass: 'border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)]',
    icon: FiAlertTriangle,
  },
  paid: {
    label: 'Lunas',
    badgeClass: 'border-[var(--jk-success-text)]/25 bg-[var(--jk-success-bg)] text-[var(--jk-success-text)]',
    icon: FiCheckCircle,
  },
};

function InvoiceThumb({ src, alt }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (!showImage) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[var(--jk-sage-100)] text-[11px] font-semibold text-[var(--jk-muted)]">
        <FiCamera className="mb-1 h-4 w-4 text-[var(--jk-sage-600)]" aria-hidden="true" />
        <span>KOS</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={240}
      height={160}
      loading="lazy"
      onError={() => setFailedSrc(src)}
      className="h-full w-full object-cover"
    />
  );
}

export default function MyInvoicesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const searchInputId = useId();
  const listRef = useRef(null);
  const flipStateRef = useRef(null);

  useEffect(() => {
    if (user?.role === 'pemilik') {
      navigate('/dashboard?tab=invoices', { replace: true });
    }
  }, [user, navigate]);

  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [payError, setPayError] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [payingId, setPayingId] = useState(null);
  const [activePaymentData, setActivePaymentData] = useState(null);
  const [reminderToast, setReminderToast] = useState(null);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/invoices', { params: { limit: 100 } });
      setInvoices(res.data?.invoices || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal memuat daftar tagihan');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get('/invoices', { params: { limit: 100 } });
        if (active) setInvoices(res.data?.invoices || []);
      } catch (err) {
        if (active) setError(err.response?.data?.error || 'Gagal memuat daftar tagihan');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();

    connectSocket();
    const handleInvoiceReminder = (payload) => {
      setReminderToast({
        title: payload.title || 'Pengingat Tagihan',
        message: payload.message,
        invoiceId: payload.invoice_id,
      });
      load();
    };
    socket.on('invoiceReminder', handleInvoiceReminder);

    return () => {
      active = false;
      socket.off('invoiceReminder', handleInvoiceReminder);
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
    const counts = { all: invoices.length, unpaid: 0, overdue: 0, paid: 0 };
    invoices.forEach((inv) => {
      if (inv.status === 'unpaid') counts.unpaid += 1;
      else if (inv.status === 'overdue') counts.overdue += 1;
      else if (inv.status === 'paid') counts.paid += 1;
    });
    return counts;
  }, [invoices]);

  const totalOutstanding = useMemo(() => {
    return invoices
      .filter((inv) => inv.status === 'unpaid' || inv.status === 'overdue')
      .reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    let list = invoices;
    if (activeTab === 'unpaid') list = list.filter((i) => i.status === 'unpaid');
    else if (activeTab === 'overdue') list = list.filter((i) => i.status === 'overdue');
    else if (activeTab === 'paid') list = list.filter((i) => i.status === 'paid');

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (i) =>
          i.kos?.name?.toLowerCase().includes(q) ||
          i.room?.room_number?.toLowerCase().includes(q) ||
          String(i.id).includes(q)
      );
    }
    return list;
  }, [invoices, activeTab, searchQuery]);

  const handlePay = async (invoice) => {
    setPayingId(invoice.id);
    setPayError('');
    try {
      const res = await api.post(`/invoices/${invoice.id}/pay`);
      const { redirect_url, token, order_id, amount, is_mock } = res.data;

      if (redirect_url && !is_mock) {
        window.open(redirect_url, '_blank', 'noopener,noreferrer');
      }

      setActivePaymentData({
        invoice,
        redirect_url,
        token,
        order_id,
        amount,
        is_mock,
      });
    } catch (err) {
      setPayError(err.response?.data?.error || 'Gagal menyiapkan pembayaran tagihan.');
    } finally {
      setPayingId(null);
    }
  };

  return (
    <div className="flex-1 bg-[var(--jk-cream-50)] py-7 sm:py-8">
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 text-left sm:px-6 lg:px-8">
        {/* Real-time Reminder Toast */}
        <AnimatePresence>
          {reminderToast && (
            <motion.div
              key="invoice-reminder-toast"
              role="status"
              aria-live="polite"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: shouldReduceMotion ? 0 : JK_MOTION.durationFast }}
              className="flex items-start justify-between gap-3 rounded-[16px] border border-[var(--jk-warn-fill)]/40 bg-[var(--jk-warn-bg)] p-4 text-[var(--jk-warn-text)] shadow-[var(--jk-shadow-lift)]"
            >
              <div className="flex items-start gap-2.5 text-xs">
                <FiBell className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div className="space-y-0.5">
                  <p className="text-sm font-bold">{reminderToast.title}</p>
                  <p className="leading-relaxed">{reminderToast.message}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReminderToast(null)}
                aria-label="Tutup pengingat"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-black/5"
              >
                <FiX className="h-4 w-4" aria-hidden="true" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="jk-label text-[var(--jk-sage-700)]">Pembayaran &amp; riwayat</p>
            <h1 className="jk-display mt-1 text-[clamp(1.6rem,2vw+0.8rem,2.2rem)] font-semibold leading-tight text-[var(--jk-ink)]">
              Tagihan Saya
            </h1>
            <p className="mt-1 text-sm text-[var(--jk-muted)]">
              Kelola jatuh tempo sewa kos dan selesaikan pembayaran digital melalui QRIS Midtrans.
            </p>
          </div>

          <Link to="/bookings" className="jk-btn-outline self-start text-xs sm:self-auto sm:text-sm">
            <FiClipboard className="h-4 w-4 text-[var(--jk-sage-700)]" aria-hidden="true" />
            <span>Pemesanan Saya</span>
          </Link>
        </div>

        {payError && (
          <div
            role="alert"
            className="rounded-[12px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-3.5 text-xs font-semibold text-[var(--jk-danger-text)]"
          >
            {payError}
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="jk-card p-5">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
              Total Perlu Dibayar
            </span>
            <span className="jk-tabular mt-1.5 block text-2xl font-extrabold text-[var(--jk-wood-500)]">
              {formatCurrency(totalOutstanding)}
            </span>
            <span className="jk-tabular mt-0.5 block text-xs text-[var(--jk-muted)]">
              {tabCounts.unpaid + tabCounts.overdue} tagihan aktif
            </span>
          </div>

          <div className="rounded-[14px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-5">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--jk-danger-text)]">
              Lewat Jatuh Tempo
            </span>
            <span className="jk-tabular mt-1.5 block text-2xl font-extrabold text-[var(--jk-danger-text)]">
              {tabCounts.overdue} Tagihan
            </span>
            <span className="mt-0.5 block text-xs text-[var(--jk-danger-text)]/85">
              Harap segera diselesaikan
            </span>
          </div>

          <div className="rounded-[14px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-5">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--jk-sage-700)]">
              Riwayat Lunas
            </span>
            <span className="jk-tabular mt-1.5 block text-2xl font-extrabold text-[var(--jk-sage-700)]">
              {tabCounts.paid} Pembayaran
            </span>
            <span className="mt-0.5 block text-xs text-[var(--jk-sage-700)]">
              Tercatat di sistem
            </span>
          </div>
        </div>

        {/* Filter Tabs & Search */}
        <div className="flex min-w-0 flex-col justify-between gap-3 border-b border-[var(--jk-cream-300)] pb-3 md:flex-row md:items-center">
          <div
            role="tablist"
            aria-label="Filter status tagihan"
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
                      layoutId="my-invoices-tab"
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
              Cari kos, kamar, atau ID tagihan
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
              placeholder="Cari kos, kamar, ID..."
              className="min-h-10 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] py-1.5 pl-9 pr-3 text-xs font-medium text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
            />
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div role="status" aria-label="Memuat tagihan" className="space-y-4">
            <span className="sr-only">Memuat tagihan...</span>
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                aria-hidden="true"
                className="h-40 animate-pulse rounded-[16px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-200)]"
              />
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="space-y-3 rounded-[16px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-8 text-center"
          >
            <p className="text-sm font-semibold text-[var(--jk-danger-text)]">{error}</p>
            <button type="button" onClick={fetchInvoices} className="jk-btn-primary text-xs">
              Coba Lagi
            </button>
          </div>
        ) : filteredInvoices.length === 0 ? (
          <div className="space-y-3 rounded-[18px] border border-dashed border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] p-10 text-center sm:p-14">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[14px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]">
              <FiFileText className="h-7 w-7" aria-hidden="true" />
            </div>
            <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)]">
              {searchQuery ? 'Tidak Ada Tagihan yang Cocok' : 'Tidak Ada Tagihan'}
            </h2>
            <p className="mx-auto max-w-sm text-sm text-[var(--jk-muted)]">
              {searchQuery
                ? `Tidak ditemukan tagihan dengan kata kunci "${searchQuery}".`
                : 'Belum ada tagihan pada kategori ini.'}
            </p>
          </div>
        ) : (
          <div ref={listRef} className="space-y-4">
            {filteredInvoices.map((inv) => {
              const badge = STATUS_CONFIG[inv.status] || {
                label: inv.status,
                badgeClass: 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-200)] text-[var(--jk-ink)]',
                icon: FiClock,
              };
              const BadgeIcon = badge.icon;
              const isUnpaid = inv.status === 'unpaid' || inv.status === 'overdue';
              const isPaying = payingId === inv.id;

              return (
                <article
                  key={inv.id}
                  data-flip-id={`invoice-${inv.id}`}
                  className="jk-card space-y-4 p-5"
                >
                  <div className="flex flex-col justify-between gap-2 border-b border-[var(--jk-cream-300)] pb-3 sm:flex-row sm:items-center">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="jk-tabular font-extrabold text-[var(--jk-ink)]">
                        Tagihan #{inv.id}
                      </span>
                      <span aria-hidden="true" className="text-[var(--jk-cream-border)]">
                        /
                      </span>
                      <span className="text-[var(--jk-muted)]">
                        Jatuh tempo:{' '}
                        <strong
                          className={`jk-tabular ${
                            inv.status === 'overdue'
                              ? 'text-[var(--jk-danger-text)]'
                              : 'text-[var(--jk-ink)]'
                          }`}
                        >
                          {inv.due_date}
                        </strong>
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 self-start rounded-full border px-3 py-1 text-xs font-bold sm:self-auto ${badge.badgeClass}`}
                    >
                      <BadgeIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{badge.label}</span>
                    </span>
                  </div>

                  <div className="flex flex-col gap-4 md:flex-row md:items-start">
                    <div className="h-28 w-full shrink-0 overflow-hidden rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-sage-100)] md:h-24 md:w-36">
                      <InvoiceThumb
                        src={inv.kos?.primary_photo ? getPhotoUrl(inv.kos.primary_photo) : null}
                        alt={inv.kos?.name || 'Foto kos'}
                      />
                    </div>

                    <div className="w-full min-w-0 flex-1 space-y-1.5 text-xs">
                      <Link
                        to={`/kos/${inv.kos?.id}`}
                        className="jk-display line-clamp-1 text-lg font-semibold text-[var(--jk-ink)] underline-offset-4 hover:text-[var(--jk-wood-500)] hover:underline"
                      >
                        {inv.kos?.name}
                      </Link>
                      <p className="flex items-center gap-1.5 text-[var(--jk-muted)]">
                        <FiMapPin
                          className="h-3.5 w-3.5 shrink-0 text-[var(--jk-wood-500)]"
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {inv.kos?.address}, {inv.kos?.district}
                        </span>
                      </p>

                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <span className="font-semibold text-[var(--jk-ink-body)]">
                          Unit: {inv.room?.room_number || `Kamar #${inv.room?.id}`}
                        </span>
                        <span aria-hidden="true" className="text-[var(--jk-cream-border)]">
                          /
                        </span>
                        <span className="jk-tabular text-base font-extrabold text-[var(--jk-wood-500)]">
                          {formatCurrency(inv.amount)}
                        </span>
                      </div>

                      {inv.paid_at && (
                        <p className="flex items-center gap-1 text-xs font-semibold text-[var(--jk-success-text)]">
                          <FiCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            Dibayar pada{' '}
                            {new Date(inv.paid_at).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}{' '}
                            via {inv.payment_method?.toUpperCase()}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="flex w-full shrink-0 flex-col gap-2 pt-1 md:w-44 md:pt-0">
                      {isUnpaid && (
                        <button
                          type="button"
                          disabled={isPaying}
                          onClick={() => handlePay(inv)}
                          className="jk-btn-primary min-h-10 w-full px-3 py-2 text-xs"
                        >
                          <FiCreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isPaying ? 'Menyiapkan...' : 'Bayar Sekarang'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setSelectedInvoice(inv)}
                        className="jk-btn-outline min-h-10 w-full px-3 py-2 text-xs"
                      >
                        Lihat Rincian
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <InvoiceDetailModal
        isOpen={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        invoice={selectedInvoice}
        onPaymentInitiated={(payPayload) => {
          setSelectedInvoice(null);
          setActivePaymentData(payPayload);
          fetchInvoices();
        }}
      />

      <PaymentModal
        isOpen={Boolean(activePaymentData)}
        onClose={() => setActivePaymentData(null)}
        paymentData={activePaymentData}
        onPaymentSuccess={() => {
          fetchInvoices();
        }}
      />
    </div>
  );
}
