import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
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
  FiPlus,
  FiDownload,
  FiSlash,
} from 'react-icons/fi';
import api from '../../../services/api';
import { formatCurrency } from '../../../utils/formatCurrency';
import { getPhotoUrl } from '../../../utils/imageUrl';
import { exportToCsv } from '../../../utils/exportCsv';
import ManualPaymentModal from './ManualPaymentModal';

const TABS = [
  { id: 'unpaid', label: 'Belum Dibayar' },
  { id: 'partial', label: 'Dibayar Sebagian' },
  { id: 'overdue', label: 'Lewat Jatuh Tempo' },
  { id: 'paid', label: 'Lunas' },
  { id: 'cancelled', label: 'Dibatalkan' },
  { id: 'all', label: 'Semua Tagihan' },
];

const STATUS_CONFIG = {
  unpaid: {
    label: 'Belum Dibayar',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    icon: FiClock,
  },
  partial: {
    label: 'Dibayar Sebagian',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
    icon: FiDollarSign,
  },
  overdue: {
    label: 'Lewat Jatuh Tempo',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    icon: FiAlertTriangle,
  },
  paid: {
    label: 'Lunas',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    icon: FiCheckCircle,
  },
  cancelled: {
    label: 'Dibatalkan',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    icon: FiSlash,
  },
};

export default function TagihanPenghuniTab({ kosList = [], onStatsUpdated }) {
  const navigate = useNavigate();

  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('unpaid');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKosFilter, setSelectedKosFilter] = useState('');

  // Modals & Feedback
  const [manualPaymentInvoice, setManualPaymentInvoice] = useState(null);
  const [remindingId, setRemindingId] = useState(null);
  const [actionFeedback, setActionFeedback] = useState(null);

  // Create manual/additional invoice modal (M5.2)
  const [createOpen, setCreateOpen] = useState(false);
  const [activeTenants, setActiveTenants] = useState([]);
  const [createForm, setCreateForm] = useState({
    booking_id: '',
    invoice_type: 'additional',
    description: '',
    amount: '',
    due_date: new Date().toISOString().slice(0, 10),
  });
  const [creating, setCreating] = useState(false);

  // Cancel invoice modal (§9.3)
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/invoices', { params: { limit: 100 } });
      const data = res.data?.invoices || [];
      setInvoices(data);
      if (onStatsUpdated) {
        onStatsUpdated(data);
      }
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

  // Tab counts
  const tabCounts = useMemo(() => {
    const counts = { all: invoices.length, unpaid: 0, partial: 0, overdue: 0, paid: 0, cancelled: 0 };
    invoices.forEach((inv) => {
      if (counts[inv.status] !== undefined) counts[inv.status] += 1;
    });
    return counts;
  }, [invoices]);

  // Total sums
  const totals = useMemo(() => {
    let unpaidSum = 0;
    let overdueSum = 0;
    let paidSum = 0;

    invoices.forEach((inv) => {
      const amt = parseFloat(inv.amount) || 0;
      const paidAmt = parseFloat(inv.paid_amount || 0);
      if (inv.status === 'unpaid' || inv.status === 'partial') {
        unpaidSum += Math.max(0, amt - paidAmt);
        paidSum += paidAmt;
      } else if (inv.status === 'overdue') {
        overdueSum += Math.max(0, amt - paidAmt);
        paidSum += paidAmt;
      } else if (inv.status === 'paid') {
        paidSum += amt;
      }
    });

    return {
      unpaidSum,
      overdueSum,
      paidSum,
      outstandingSum: unpaidSum + overdueSum,
    };
  }, [invoices]);

  // Filtered invoices
  const filteredInvoices = useMemo(() => {
    let list = invoices;

    if (activeTab !== 'all') {
      list = list.filter((i) => i.status === activeTab);
    }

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

  // Send single reminder (F-35)
  const handleSendReminder = async (invoice) => {
    setRemindingId(invoice.id);
    setActionFeedback(null);
    try {
      await api.post(`/invoices/${invoice.id}/remind`, {
        note: `Pengingat pembayaran sewa kos kamar ${
          invoice.room?.room_number || ''
        } sebesar ${formatCurrency(invoice.amount)}`,
      });

      setActionFeedback({
        type: 'success',
        text: `Pengingat tagihan #${invoice.id} berhasil dikirimkan ke ${
          invoice.tenant?.name || 'penyewa'
        } via notifikasi in-app dan email.`,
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

  // Payment recorded handler (F-33)
  const handlePaymentRecorded = (updatedInvoice) => {
    setInvoices((prev) =>
      prev.map((i) => (i.id === updatedInvoice.id ? updatedInvoice : i))
    );
    setActionFeedback({
      type: 'success',
      text: `Pembayaran tagihan #${updatedInvoice.id} dari ${
        updatedInvoice.tenant?.name || 'Penyewa'
      } berhasil dicatat (${updatedInvoice.status === 'paid' ? 'LUNAS' : 'DIBAYAR SEBAGIAN'}).`,
    });
  };

  const handleOpenCreateModal = async () => {
    setCreateOpen(true);
    try {
      const res = await api.get('/mitra/tenants', { params: { status: 'active' } });
      const list = res.data?.tenants || [];
      setActiveTenants(list);
      if (list.length > 0 && !createForm.booking_id) {
        setCreateForm((prev) => ({ ...prev, booking_id: String(list[0].id) }));
      }
    } catch {
      setActiveTenants([]);
    }
  };

  const handleCreateManualInvoice = async (e) => {
    e.preventDefault();
    setCreating(true);
    setActionFeedback(null);
    try {
      await api.post('/invoices/manual-create', {
        ...createForm,
        booking_id: Number(createForm.booking_id),
        amount: parseFloat(createForm.amount),
      });
      setCreateOpen(false);
      setCreateForm({
        booking_id: '',
        invoice_type: 'additional',
        description: '',
        amount: '',
        due_date: new Date().toISOString().slice(0, 10),
      });
      setActionFeedback({ type: 'success', text: 'Tagihan tambahan berhasil diterbitkan untuk penyewa.' });
      await fetchInvoices();
    } catch (err) {
      setActionFeedback({ type: 'error', text: err.response?.data?.error || 'Gagal menerbitkan tagihan tambahan' });
    } finally {
      setCreating(false);
    }
  };

  const handleCancelInvoice = async (e) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelling(true);
    setActionFeedback(null);
    try {
      const res = await api.put(`/invoices/${cancelTarget.id}/cancel`, { reason: cancelReason });
      const updated = res.data?.invoice;
      setInvoices((prev) => prev.map((i) => (i.id === cancelTarget.id ? updated || { ...i, status: 'cancelled' } : i)));
      setCancelTarget(null);
      setCancelReason('');
      setActionFeedback({ type: 'success', text: `Tagihan #${cancelTarget.id} telah dibatalkan.` });
    } catch (err) {
      setActionFeedback({ type: 'error', text: err.response?.data?.error || 'Gagal membatalkan tagihan' });
    } finally {
      setCancelling(false);
    }
  };

  const handleExportCsv = () => {
    exportToCsv(
      `rekap-tagihan-jejakos-${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID Tagihan', 'Penyewa', 'Kos', 'Kamar', 'Jenis', 'Deskripsi', 'Nominal', 'Terbayar', 'Jatuh Tempo', 'Status', 'Metode'],
      filteredInvoices.map((inv) => [
        inv.id,
        inv.tenant?.name || '-',
        inv.kos?.name || '-',
        inv.room?.room_number || `#${inv.room?.id}`,
        inv.invoice_type || 'rent',
        inv.description || '-',
        inv.amount,
        inv.paid_amount || 0,
        inv.due_date,
        inv.status,
        inv.payment_method || '-',
      ])
    );
  };

  const handleStartChat = async (invoice) => {
    try {
      const res = await api.post('/conversations', {
        kos_id: invoice.kos?.id,
        recipient_id: invoice.tenant?.id,
      });
      const convId = res.data?.conversation?.id;
      if (convId) {
        navigate(`/conversations?id=${convId}`);
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Gagal memulai percakapan');
    }
  };

  return (
    <div className="space-y-6 text-left">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={handleExportCsv}
          className="px-3.5 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
        >
          <FiDownload className="w-3.5 h-3.5" />
          <span>Ekspor Rekap CSV</span>
        </button>
        <button
          type="button"
          onClick={handleOpenCreateModal}
          className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition shadow-xs flex items-center gap-1.5 cursor-pointer"
        >
          <FiPlus className="w-3.5 h-3.5" />
          <span>Buat Tagihan Tambahan</span>
        </button>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 bg-amber-50/70 rounded-2xl border border-amber-200/80 shadow-xs">
          <p className="text-xs font-medium text-amber-800 uppercase tracking-wider">
            Total Belum Terbayar
          </p>
          <p className="text-2xl font-extrabold text-amber-900 mt-1">
            {formatCurrency(totals.outstandingSum)}
          </p>
          <p className="text-[11px] text-amber-700 mt-0.5">
            {tabCounts.unpaid + tabCounts.partial + tabCounts.overdue} tagihan aktif
          </p>
        </div>

        <div className="p-5 bg-rose-50/70 rounded-2xl border border-rose-200/80 shadow-xs">
          <p className="text-xs font-medium text-rose-800 uppercase tracking-wider">
            Tertunggak / Lewat Tempo
          </p>
          <p className="text-2xl font-extrabold text-rose-900 mt-1">
            {formatCurrency(totals.overdueSum)}
          </p>
          <p className="text-[11px] text-rose-700 mt-0.5">
            {tabCounts.overdue} tagihan perlu diingatkan
          </p>
        </div>

        <div className="p-5 bg-emerald-50/70 rounded-2xl border border-emerald-200/80 shadow-xs">
          <p className="text-xs font-medium text-emerald-800 uppercase tracking-wider">
            Penerimaan Sewa Lunas
          </p>
          <p className="text-2xl font-extrabold text-emerald-900 mt-1">
            {formatCurrency(totals.paidSum)}
          </p>
          <p className="text-[11px] text-emerald-700 mt-0.5">
            {tabCounts.paid} pembayaran tercatat
          </p>
        </div>
      </div>

      {/* Action feedback banner */}
      {actionFeedback && (
        <div
          className={`p-4 rounded-2xl border text-xs flex items-center justify-between gap-3 shadow-xs ${
            actionFeedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span>
              {actionFeedback.type === 'success' ? (
                <FiCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <FiAlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
            </span>
            <span className="font-semibold break-words">{actionFeedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            aria-label="Tutup"
            className="shrink-0 text-slate-400 hover:text-slate-600 font-bold p-1 cursor-pointer"
          >
            <FiX className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tabs & Filters Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {TABS.map((tab) => {
            const count = tabCounts[tab.id] || 0;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-2 px-3 text-xs font-bold rounded-xl transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                    isActive ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Filter by Kos & Search Bar */}
        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          {kosList.length > 1 && (
            <select
              value={selectedKosFilter}
              onChange={(e) => setSelectedKosFilter(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium text-slate-700 sm:w-auto"
            >
              <option value="">Semua Kos Anda</option>
              {kosList.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </select>
          )}

          <div className="relative w-full sm:w-56">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari penyewa, kamar..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium text-slate-800"
            />
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
              <FiSearch className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </div>

      {/* Invoice List */}
      {loading ? (
        <div className="py-20 flex justify-center items-center">
          <div className="animate-spin rounded-full h-8 w-8 border-3 border-emerald-600 border-t-transparent" />
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-white rounded-3xl border border-red-200 shadow-xs space-y-3">
          <p className="text-sm font-semibold text-red-600">{error}</p>
          <button
            type="button"
            onClick={fetchInvoices}
            className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      ) : filteredInvoices.length === 0 ? (
        <div className="py-16 text-center bg-white rounded-3xl border border-dashed border-slate-300 p-8 space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-50 text-slate-400 flex items-center justify-center border border-slate-200">
            <FiFileText className="w-7 h-7 text-slate-300" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {searchQuery || selectedKosFilter
                ? 'Tidak Ada Tagihan yang Cocok'
                : 'Tidak Ada Tagihan di Kategori Ini'}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-0.5">
              {searchQuery || selectedKosFilter
                ? 'Coba ganti filter kos atau kata kunci pencarian.'
                : 'Tagihan sewa penghuni akan otomatis tercatat di sini saat pemesanan kamar disetujui.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredInvoices.map((inv) => {
            const badge = STATUS_CONFIG[inv.status] || {
              label: inv.status,
              badgeClass: 'bg-slate-100 text-slate-800 border-slate-200',
              icon: FiClock,
            };
            const BadgeIcon = badge.icon;

            const isUnpaid = inv.status === 'unpaid' || inv.status === 'partial' || inv.status === 'overdue';
            const isReminding = remindingId === inv.id;

            const waUrl = inv.tenant?.phone
              ? `https://wa.me/${inv.tenant.phone.replace(/^0/, '62').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                  `Halo ${inv.tenant.name || 'Penyewa'}, mengenai tagihan sewa kamar ${
                    inv.room?.room_number || ''
                  } di ${inv.kos?.name || ''} sebesar ${formatCurrency(
                    inv.amount
                  )} yang jatuh tempo pada ${inv.due_date}.`
                )}`
              : null;

            return (
              <div
                key={inv.id}
                className="p-5 bg-white rounded-3xl border border-slate-200 shadow-xs hover:border-slate-300 transition space-y-4"
              >
                {/* Header row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-extrabold text-slate-800">Tagihan #{inv.id}</span>
                    <span className="text-slate-300">•</span>
                    <span className="text-slate-500">
                      Jatuh tempo:{' '}
                      <strong
                        className={inv.status === 'overdue' ? 'text-rose-600' : 'text-slate-800'}
                      >
                        {inv.due_date}
                      </strong>
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border self-start sm:self-auto ${badge.badgeClass}`}
                  >
                    <BadgeIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{badge.label}</span>
                  </span>
                </div>

                {/* Body Row */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                  {/* Column 1: Penghuni */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Penyewa Kamar
                    </span>
                    <div className="flex items-center gap-3">
                      {inv.tenant?.photo_url ? (
                        <img
                          src={getPhotoUrl(inv.tenant?.photo_url)}
                          alt={inv.tenant?.name}
                          className="w-10 h-10 rounded-full object-cover border border-emerald-500 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center text-xs shrink-0">
                          {(inv.tenant?.name || 'U')[0].toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 text-xs">
                        <p className="font-bold text-slate-900 truncate">
                          {inv.tenant?.name || 'Penyewa'}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {inv.tenant?.phone || 'No. HP belum diisi'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Column 2: Rincian Kamar & Biaya */}
                  <div className="space-y-1.5 text-xs">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Properti & Unit
                    </span>
                    <p className="font-bold text-slate-900 truncate">{inv.kos?.name}</p>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-600 font-semibold">
                        Unit: {inv.room?.room_number || `Kamar #${inv.room?.id}`}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="font-extrabold text-emerald-700 text-sm">
                        {formatCurrency(inv.amount)}
                      </span>
                    </div>
                    {inv.description && (
                      <p className="text-[11px] font-semibold text-slate-700">
                        {inv.invoice_type === 'additional' ? 'Tagihan Tambahan: ' : inv.invoice_type === 'adjustment' ? 'Penyesuaian: ' : ''}
                        {inv.description}
                      </p>
                    )}
                    {Number(inv.paid_amount || 0) > 0 && inv.status !== 'paid' && (
                      <p className="text-[11px] font-semibold text-blue-700">
                        Terbayar sebagian: {formatCurrency(inv.paid_amount)} (Sisa {formatCurrency(inv.amount - inv.paid_amount)})
                      </p>
                    )}
                    {inv.proof_url && (
                      <a href={getPhotoUrl(inv.proof_url)} target="_blank" rel="noreferrer" className="inline-block text-[11px] font-bold text-emerald-700 underline">
                        Lihat Bukti Bayar
                      </a>
                    )}
                    {inv.cancel_reason && (
                      <p className="text-[11px] italic text-rose-700">Alasan batal: {inv.cancel_reason}</p>
                    )}

                    {inv.paid_at && (
                      <p className="text-[11px] text-emerald-700 font-medium pt-0.5 flex items-center gap-1">
                        <FiCheck className="w-3.5 h-3.5 shrink-0" />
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
                      <p className="text-[10px] text-slate-400 italic line-clamp-1">
                        Ket: &ldquo;{inv.payment_ref}&rdquo;
                      </p>
                    )}
                  </div>

                  {/* Column 3: Actions for Owner (F-33, F-35) */}
                  <div className="space-y-2 md:pl-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Tindakan
                    </span>

                    {/* Tombol Catat Bayar Manual (F-33) */}
                    {isUnpaid ? (
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() => setManualPaymentInvoice(inv)}
                          className="w-full py-2 px-3 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <FiDollarSign className="w-3.5 h-3.5" />
                          <span>Catat Bayar Manual</span>
                        </button>

                        {/* Tombol Kirim Pengingat (F-35) */}
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            disabled={isReminding}
                            onClick={() => handleSendReminder(inv)}
                            className="py-1.5 px-2 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl transition flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <FiBell className="w-3.5 h-3.5" />
                            <span>{isReminding ? 'Mengirim...' : 'Ingatkan'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCancelTarget(inv);
                              setCancelReason('');
                            }}
                            className="py-1.5 px-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <FiSlash className="w-3.5 h-3.5" />
                            <span>Batalkan</span>
                          </button>
                        </div>
                      </div>
                    ) : inv.status === 'cancelled' ? (
                      <div className="p-2 bg-slate-50 rounded-xl border border-slate-200 text-center text-xs font-semibold text-slate-600">
                        Tagihan Dibatalkan
                      </div>
                    ) : (
                      <div className="p-2 bg-emerald-50/60 rounded-xl border border-emerald-100 text-center">
                        <span className="text-xs font-bold text-emerald-800 block flex items-center justify-center gap-1">
                          <FiCheck className="w-3.5 h-3.5" />
                          <span>Pembayaran Selesai</span>
                        </span>
                        <span className="text-[10px] text-emerald-600 block mt-0.5">
                          Metode: {inv.payment_method?.toUpperCase() || 'MANUAL'}
                        </span>
                      </div>
                    )}

                    {/* Contacts */}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleStartChat(inv)}
                        className="flex-1 py-1.5 px-2.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <FiMessageCircle className="w-3.5 h-3.5" />
                        <span>Chat</span>
                      </button>

                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex-1 py-1.5 px-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition text-center shadow-xs"
                        >
                          WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Manual Payment Modal (F-33) */}
      <ManualPaymentModal
        isOpen={Boolean(manualPaymentInvoice)}
        onClose={() => setManualPaymentInvoice(null)}
        invoice={manualPaymentInvoice}
        onPaymentRecorded={handlePaymentRecorded}
      />

      {/* Modal Buat Tagihan Tambahan (M5.2) */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-base text-slate-900">Buat Tagihan Manual / Tambahan</h3>
              <button type="button" onClick={() => setCreateOpen(false)} aria-label="Tutup"><FiX className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCreateManualInvoice} className="space-y-3 text-xs">
              <label className="block font-bold text-slate-700">
                Penghuni Aktif <span className="text-rose-500">*</span>
                <select
                  required
                  value={createForm.booking_id}
                  onChange={(e) => setCreateForm({ ...createForm, booking_id: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-normal"
                >
                  {activeTenants.length === 0 ? (
                    <option value="">Tidak ada penghuni aktif</option>
                  ) : (
                    activeTenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.tenant_name} — {t.kos_name} ({t.room_number})
                      </option>
                    ))
                  )}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block font-bold text-slate-700">
                  Jenis Tagihan
                  <select
                    value={createForm.invoice_type}
                    onChange={(e) => setCreateForm({ ...createForm, invoice_type: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-normal"
                  >
                    <option value="additional">Biaya Tambahan (Listrik/Air/Denda)</option>
                    <option value="rent">Tagihan Sewa</option>
                    <option value="adjustment">Penyesuaian Tagihan</option>
                  </select>
                </label>
                <label className="block font-bold text-slate-700">
                  Nominal (Rp) <span className="text-rose-500">*</span>
                  <input
                    type="number"
                    min="1000"
                    step="1000"
                    required
                    value={createForm.amount}
                    onChange={(e) => setCreateForm({ ...createForm, amount: e.target.value })}
                    placeholder="50000"
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                  />
                </label>
              </div>
              <label className="block font-bold text-slate-700">
                Jatuh Tempo <span className="text-rose-500">*</span>
                <input
                  type="date"
                  required
                  value={createForm.due_date}
                  onChange={(e) => setCreateForm({ ...createForm, due_date: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 font-normal"
                />
              </label>
              <label className="block font-bold text-slate-700">
                Rincian / Deskripsi <span className="text-rose-500">*</span>
                <input
                  type="text"
                  required
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  placeholder="Contoh: Biaya token listrik bulan Desember / Denda keterlambatan"
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 font-normal"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 font-semibold text-slate-600">Batal</button>
                <button type="submit" disabled={creating || !createForm.booking_id} className="px-4 py-2 font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl disabled:opacity-50">
                  {creating ? 'Menerbitkan...' : 'Terbitkan Tagihan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Batalkan Tagihan (§9.3) */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-base text-slate-900">Batalkan Tagihan #{cancelTarget.id}</h3>
              <button type="button" onClick={() => setCancelTarget(null)} aria-label="Tutup"><FiX className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCancelInvoice} className="space-y-3 text-xs">
              <p className="text-slate-600">
                Tagihan sebesar <strong>{formatCurrency(cancelTarget.amount)}</strong> untuk <strong>{cancelTarget.tenant?.name}</strong> akan dibatalkan.
              </p>
              <label className="block font-bold text-slate-700">
                Alasan Pembatalan <span className="text-rose-500">*</span>
                <textarea
                  rows={3}
                  required
                  minLength={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Contoh: Salah input nominal / penyewa sudah check-out lebih awal"
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 font-normal"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCancelTarget(null)} className="px-4 py-2 font-semibold text-slate-600">Kembali</button>
                <button type="submit" disabled={cancelling} className="px-4 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl disabled:opacity-50">
                  {cancelling ? 'Memproses...' : 'Konfirmasi Batalkan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
