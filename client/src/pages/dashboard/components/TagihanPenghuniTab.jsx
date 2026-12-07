import { useState, useEffect, useCallback, useMemo, useId } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  FiClock,
  FiAlertTriangle,
  FiCheckCircle,
  FiCheck,
  FiX,
  FiSearch,
  FiFileText,
  FiDollarSign,
  FiBell,
  FiMessageCircle,
} from 'react-icons/fi';
import api from '../../../services/api';
import { formatCurrency } from '../../../utils/formatCurrency';
import { getPhotoUrl } from '../../../utils/imageUrl';
import { JK_MOTION } from '../../../lib/gsap';
import ManualPaymentModal from './ManualPaymentModal';

const TABS = [
  { id: 'unpaid', label: 'Belum Dibayar' },
  { id: 'overdue', label: 'Lewat Jatuh Tempo' },
  { id: 'paid', label: 'Lunas' },
  { id: 'all', label: 'Semua Tagihan' },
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

function TenantThumb({ src, name }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (!showImage) {
    return (
      <div
        aria-hidden="true"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] text-xs font-bold text-[var(--jk-sage-700)]"
      >
        {(name || 'P')[0].toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name || 'Penyewa'}
      width={40}
      height={40}
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className="h-10 w-10 shrink-0 rounded-full border border-[var(--jk-sage-border)] object-cover"
    />
  );
}

export default function TagihanPenghuniTab({ kosList = [], onStatsUpdated }) {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const idPrefix = useId();

  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('unpaid');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKosFilter, setSelectedKosFilter] = useState('');

  const [manualPaymentInvoice, setManualPaymentInvoice] = useState(null);
  const [remindingId, setRemindingId] = useState(null);
  const [actionFeedback, setActionFeedback] = useState(null);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/invoices', { params: { limit: 100 } });
      const data = res.data?.invoices || [];
      setInvoices(data);
      if (onStatsUpdated) onStatsUpdated(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal memuat tagihan penghuni');
    } finally {
      setLoading(false);
    }
  }, [onStatsUpdated]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get('/invoices', { params: { limit: 100 } });
        const data = res.data?.invoices || [];
        if (active) {
          setInvoices(data);
          if (onStatsUpdated) onStatsUpdated(data);
        }
      } catch (err) {
        if (active) setError(err.response?.data?.error || 'Gagal memuat tagihan penghuni');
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
    const counts = { all: invoices.length, unpaid: 0, overdue: 0, paid: 0 };
    invoices.forEach((inv) => {
      if (inv.status === 'unpaid') counts.unpaid += 1;
      else if (inv.status === 'overdue') counts.overdue += 1;
      else if (inv.status === 'paid') counts.paid += 1;
    });
    return counts;
  }, [invoices]);

  const totals = useMemo(() => {
    let unpaidSum = 0;
    let overdueSum = 0;
    let paidSum = 0;
    invoices.forEach((inv) => {
      const amt = parseFloat(inv.amount) || 0;
      if (inv.status === 'unpaid') unpaidSum += amt;
      else if (inv.status === 'overdue') overdueSum += amt;
      else if (inv.status === 'paid') paidSum += amt;
    });
    return { unpaidSum, overdueSum, paidSum, outstandingSum: unpaidSum + overdueSum };
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    let list = invoices;
    if (activeTab === 'unpaid') list = list.filter((i) => i.status === 'unpaid');
    else if (activeTab === 'overdue') list = list.filter((i) => i.status === 'overdue');
    else if (activeTab === 'paid') list = list.filter((i) => i.status === 'paid');

    if (selectedKosFilter) {
      list = list.filter((i) => String(i.kos?.id) === String(selectedKosFilter));
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (i) =>
          i.tenant?.name?.toLowerCase().includes(q) ||
          i.tenant?.phone?.includes(q) ||
          i.room?.room_number?.toLowerCase().includes(q) ||
          i.kos?.name?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [invoices, activeTab, selectedKosFilter, searchQuery]);

  const handleSendReminder = async (invoice) => {
    setRemindingId(invoice.id);
    setActionFeedback(null);
    try {
      await api.post(`/invoices/${invoice.id}/remind`, {
        note: `Pengingat pembayaran sewa kos kamar ${invoice.room?.room_number || ''} sebesar ${formatCurrency(invoice.amount)}`,
      });
      setActionFeedback({
        type: 'success',
        text: `Pengingat tagihan #${invoice.id} berhasil dikirimkan ke ${invoice.tenant?.name || 'penyewa'} via notifikasi dan email.`,
      });
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: err.response?.data?.error || 'Gagal mengirimkan pengingat tagihan',
      });
    } finally {
      setRemindingId(null);
    }
  };

  const handlePaymentRecorded = (updatedInvoice) => {
    setInvoices((prev) => prev.map((i) => (i.id === updatedInvoice.id ? updatedInvoice : i)));
    setActionFeedback({
      type: 'success',
      text: `Pembayaran tagihan #${updatedInvoice.id} dari ${updatedInvoice.tenant?.name || 'Penyewa'} berhasil dicatat lunas.`,
    });
  };

  const handleStartChat = async (invoice) => {
    try {
      const res = await api.post('/conversations', {
        kos_id: invoice.kos?.id,
        recipient_id: invoice.tenant?.id,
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
    <div className="space-y-6 text-left">
      {/* Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-[14px] border border-[var(--jk-warn-fill)]/35 bg-[var(--jk-warn-bg)] p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-warn-text)]">
            Total Belum Terbayar
          </p>
          <p className="jk-tabular mt-1 text-2xl font-extrabold text-[var(--jk-warn-text)]">
            {formatCurrency(totals.outstandingSum)}
          </p>
          <p className="jk-tabular mt-0.5 text-xs text-[var(--jk-warn-text)]/85">
            {tabCounts.unpaid + tabCounts.overdue} tagihan aktif
          </p>
        </div>

        <div className="rounded-[14px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-danger-text)]">
            Tertunggak / Lewat Tempo
          </p>
          <p className="jk-tabular mt-1 text-2xl font-extrabold text-[var(--jk-danger-text)]">
            {formatCurrency(totals.overdueSum)}
          </p>
          <p className="jk-tabular mt-0.5 text-xs text-[var(--jk-danger-text)]/85">
            {tabCounts.overdue} tagihan perlu diingatkan
          </p>
        </div>

        <div className="rounded-[14px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-sage-700)]">
            Penerimaan Sewa Lunas
          </p>
          <p className="jk-tabular mt-1 text-2xl font-extrabold text-[var(--jk-wood-500)]">
            {formatCurrency(totals.paidSum)}
          </p>
          <p className="jk-tabular mt-0.5 text-xs text-[var(--jk-sage-700)]">
            {tabCounts.paid} pembayaran tercatat
          </p>
        </div>
      </div>

      {/* Feedback Banner */}
      {actionFeedback && (
        <div
          role={actionFeedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center justify-between gap-3 rounded-[14px] border p-4 text-xs font-semibold ${
            actionFeedback.type === 'success'
              ? 'border-[var(--jk-success-text)]/25 bg-[var(--jk-success-bg)] text-[var(--jk-success-text)]'
              : 'border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)]'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {actionFeedback.type === 'success' ? (
              <FiCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <FiAlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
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

      {/* Tabs & Filters */}
      <div className="flex flex-col justify-between gap-3 border-b border-[var(--jk-cream-300)] pb-3 md:flex-row md:items-center">
        <div
          role="tablist"
          aria-label="Filter status tagihan penghuni"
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
                    layoutId="tagihan-owner-tab"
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

        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          {kosList.length > 1 && (
            <div>
              <label htmlFor={`${idPrefix}-kos-filter`} className="sr-only">
                Saring berdasarkan properti kos
              </label>
              <select
                id={`${idPrefix}-kos-filter`}
                value={selectedKosFilter}
                onChange={(e) => setSelectedKosFilter(e.target.value)}
                className="min-h-10 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 text-xs font-semibold text-[var(--jk-ink)] sm:w-auto"
              >
                <option value="">Semua Kos Anda</option>
                {kosList.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="relative w-full sm:w-56">
            <label htmlFor={`${idPrefix}-search`} className="sr-only">
              Cari penyewa atau nomor kamar
            </label>
            <FiSearch
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--jk-muted)]"
              aria-hidden="true"
            />
            <input
              id={`${idPrefix}-search`}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari penyewa, kamar..."
              className="min-h-10 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] py-1.5 pl-9 pr-3 text-xs font-medium text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
            />
          </div>
        </div>
      </div>

      {/* Invoice List */}
      {loading ? (
        <div role="status" aria-label="Memuat tagihan penghuni" className="space-y-4">
          <span className="sr-only">Memuat tagihan penghuni...</span>
          {[1, 2].map((n) => (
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
        <div className="space-y-3 rounded-[18px] border border-dashed border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] p-10 text-center">
          <FiFileText className="mx-auto h-8 w-8 text-[var(--jk-sage-600)]" aria-hidden="true" />
          <h3 className="jk-display text-lg font-semibold text-[var(--jk-ink)]">
            {searchQuery || selectedKosFilter
              ? 'Tidak Ada Tagihan yang Cocok'
              : 'Tidak Ada Tagihan di Kategori Ini'}
          </h3>
          <p className="mx-auto max-w-sm text-xs text-[var(--jk-muted)]">
            {searchQuery || selectedKosFilter
              ? 'Coba ubah filter kos atau kata kunci pencarian.'
              : 'Tagihan sewa penghuni otomatis tercatat saat pemesanan kamar disetujui.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredInvoices.map((inv) => {
            const badge = STATUS_CONFIG[inv.status] || {
              label: inv.status,
              badgeClass: 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-200)] text-[var(--jk-ink)]',
              icon: FiClock,
            };
            const BadgeIcon = badge.icon;
            const isUnpaid = inv.status === 'unpaid' || inv.status === 'overdue';
            const isReminding = remindingId === inv.id;

            const waUrl = inv.tenant?.phone
              ? `https://wa.me/${inv.tenant.phone
                  .replace(/^0/, '62')
                  .replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                  `Halo ${inv.tenant.name || 'Penyewa'}, mengenai tagihan sewa kamar ${
                    inv.room?.room_number || ''
                  } di ${inv.kos?.name || ''} sebesar ${formatCurrency(
                    inv.amount
                  )} yang jatuh tempo pada ${inv.due_date}.`
                )}`
              : null;

            return (
              <article key={inv.id} className="jk-card space-y-4 p-5">
                {/* Header */}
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

                {/* Body */}
                <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-3">
                  {/* Tenant */}
                  <div className="space-y-2">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
                      Penyewa Kamar
                    </span>
                    <div className="flex items-center gap-3">
                      <TenantThumb
                        src={inv.tenant?.photo_url ? getPhotoUrl(inv.tenant.photo_url) : null}
                        name={inv.tenant?.name}
                      />
                      <div className="min-w-0 text-xs">
                        <p className="truncate text-sm font-bold text-[var(--jk-ink)]">
                          {inv.tenant?.name || 'Penyewa'}
                        </p>
                        <p className="jk-tabular truncate text-[var(--jk-muted)]">
                          {inv.tenant?.phone || 'No. HP belum diisi'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Property & Amount */}
                  <div className="space-y-1.5 text-xs">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
                      Properti &amp; Nominal
                    </span>
                    <p className="truncate text-sm font-bold text-[var(--jk-ink)]">
                      {inv.kos?.name}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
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
                      <p className="flex items-center gap-1 pt-0.5 text-xs font-semibold text-[var(--jk-success-text)]">
                        <FiCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          Lunas pada{' '}
                          {new Date(inv.paid_at).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}{' '}
                          ({inv.payment_method === 'manual' ? 'Tunai' : inv.payment_method?.toUpperCase()})
                        </span>
                      </p>
                    )}

                    {inv.payment_ref && (
                      <p className="line-clamp-1 text-[11px] italic text-[var(--jk-muted)]">
                        Ket: &ldquo;{inv.payment_ref}&rdquo;
                      </p>
                    )}
                  </div>

                  {/* Owner Actions */}
                  <div className="space-y-2.5 md:pl-2">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
                      Tindakan
                    </span>

                    {isUnpaid ? (
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() => setManualPaymentInvoice(inv)}
                          className="jk-btn-primary min-h-10 w-full px-3 py-2 text-xs"
                        >
                          <FiDollarSign className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Catat Bayar Manual</span>
                        </button>

                        <button
                          type="button"
                          disabled={isReminding}
                          onClick={() => handleSendReminder(inv)}
                          className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-[10px] border border-[var(--jk-warn-fill)]/35 bg-[var(--jk-warn-bg)] px-3 py-2 text-xs font-bold text-[var(--jk-warn-text)] transition-colors hover:opacity-90 disabled:opacity-50"
                        >
                          <FiBell className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isReminding ? 'Mengirim...' : 'Kirim Pengingat'}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="rounded-[12px] border border-[var(--jk-success-text)]/20 bg-[var(--jk-success-bg)] p-3 text-center">
                        <span className="inline-flex items-center justify-center gap-1 text-xs font-bold text-[var(--jk-success-text)]">
                          <FiCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Pembayaran Selesai</span>
                        </span>
                        <span className="mt-0.5 block text-[11px] text-[var(--jk-success-text)]/85">
                          Metode: {inv.payment_method?.toUpperCase() || 'MANUAL'}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleStartChat(inv)}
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

      <ManualPaymentModal
        isOpen={Boolean(manualPaymentInvoice)}
        onClose={() => setManualPaymentInvoice(null)}
        invoice={manualPaymentInvoice}
        onPaymentRecorded={handlePaymentRecorded}
      />
    </div>
  );
}
