import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FiCalendar,
  FiCheckCircle,
  FiDownload,
  FiFlag,
  FiHome,
  FiMessageCircle,
  FiPlus,
  FiSearch,
  FiUserCheck,
  FiUsers,
  FiX,
} from 'react-icons/fi';
import api from '../../services/api';
import useAuth from '../../hooks/useAuth';
import { formatCurrency } from '../../utils/formatCurrency';
import { exportToCsv } from '../../utils/exportCsv';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

const SOURCE_LABELS = {
  platform: 'Platform JeJakos',
  manual: 'Catat Manual (Offline)',
};

const STATUS_BADGE = {
  active: 'border-[#b9d5c7] bg-[#e6eee9] text-[#1f6b58]',
  accepted: 'border-blue-200 bg-blue-50 text-blue-800',
  completed: 'border-slate-200 bg-slate-100 text-slate-700',
};

const STATUS_LABEL = {
  active: 'Penghuni Aktif',
  accepted: 'Menunggu Check-in',
  completed: 'Sewa Selesai',
};

export default function PenghuniSewaPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [tenants, setTenants] = useState([]);
  const [kosList, setKosList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Filters
  const [statusFilter, setStatusFilter] = useState('active');
  const [kosFilter, setKosFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [search, setSearch] = useState('');

  // Manual tenancy modal (M4.3)
  const [manualOpen, setManualOpen] = useState(false);
  const [manualKosId, setManualKosId] = useState('');
  const [availableRooms, setAvailableRooms] = useState([]);
  const [manualForm, setManualForm] = useState({
    room_id: '',
    tenant_name: '',
    tenant_phone: '',
    check_in_date: todayIso(),
    check_out_date: '',
    notes: '',
    create_initial_invoice: true,
    invoice_paid: true,
  });
  const [submitting, setSubmitting] = useState(false);

  // Extend / Terminate modals (M4.4)
  const [extendTarget, setExtendTarget] = useState(null);
  const [extendDate, setExtendDate] = useState('');
  const [extendNotes, setExtendNotes] = useState('');
  const [extendCreateInvoice, setExtendCreateInvoice] = useState(true);

  const [terminateTarget, setTerminateTarget] = useState(null);
  const [terminateDate, setTerminateDate] = useState(todayIso());
  const [terminateReason, setTerminateReason] = useState('Masa sewa selesai sesuai kesepakatan');

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      const [tenRes, kosRes] = await Promise.all([
        api.get('/mitra/tenants'),
        api.get(`/kos?owner_id=${user.id}&limit=100`),
      ]);
      setTenants(tenRes.data?.tenants || []);
      setKosList(kosRes.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal memuat daftar penghuni');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Load available rooms when manual kos changes
  useEffect(() => {
    if (!manualKosId) {
      setAvailableRooms([]);
      return;
    }
    api.get(`/kos/${manualKosId}/rooms?available=true`)
      .then((res) => {
        const rooms = res.data?.rooms || [];
        setAvailableRooms(rooms);
        if (rooms.length > 0) {
          setManualForm((prev) => ({ ...prev, room_id: String(rooms[0].id) }));
        } else {
          setManualForm((prev) => ({ ...prev, room_id: '' }));
        }
      })
      .catch(() => setAvailableRooms([]));
  }, [manualKosId]);

  const counts = useMemo(() => ({
    all: tenants.length,
    active: tenants.filter((t) => t.status === 'active').length,
    manual: tenants.filter((t) => t.source === 'manual' && t.status === 'active').length,
    completed: tenants.filter((t) => t.status === 'completed').length,
  }), [tenants]);

  const filtered = useMemo(() => {
    return tenants.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (kosFilter && String(t.kos_id) !== String(kosFilter)) return false;
      if (sourceFilter && t.source !== sourceFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchName = t.tenant_name?.toLowerCase().includes(q);
        const matchPhone = t.tenant_phone?.includes(q);
        const matchRoom = t.room_number?.toLowerCase().includes(q);
        const matchKos = t.kos_name?.toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchRoom && !matchKos) return false;
      }
      return true;
    });
  }, [tenants, statusFilter, kosFilter, sourceFilter, search]);

  const handleOpenManual = () => {
    setManualKosId(kosList[0]?.id ? String(kosList[0].id) : '');
    setManualForm({
      room_id: '',
      tenant_name: '',
      tenant_phone: '',
      check_in_date: todayIso(),
      check_out_date: '',
      notes: '',
      create_initial_invoice: true,
      invoice_paid: true,
    });
    setManualOpen(true);
  };

  const handleCreateManual = async (e) => {
    e.preventDefault();
    if (!manualForm.room_id) {
      setFeedback({ type: 'error', text: 'Pilih kamar yang tersedia terlebih dahulu.' });
      return;
    }
    setSubmitting(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.post('/mitra/tenants/manual', {
        ...manualForm,
        room_id: Number(manualForm.room_id),
      });
      setManualOpen(false);
      setFeedback({ type: 'success', text: 'Penghuni manual berhasil dicatat dan status kamar diperbarui.' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.error || 'Gagal mencatat penghuni manual' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleExtend = async (e) => {
    e.preventDefault();
    if (!extendTarget || !extendDate) return;
    setSubmitting(true);
    try {
      await api.put(`/mitra/tenants/${extendTarget.id}/extend`, {
        new_check_out_date: extendDate,
        notes: extendNotes,
        create_invoice: extendCreateInvoice,
      });
      setExtendTarget(null);
      setFeedback({ type: 'success', text: `Masa sewa ${extendTarget.tenant_name} berhasil diperpanjang.` });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.error || 'Gagal memperpanjang sewa' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleTerminate = async (e) => {
    e.preventDefault();
    if (!terminateTarget) return;
    setSubmitting(true);
    try {
      await api.put(`/mitra/tenants/${terminateTarget.id}/terminate`, {
        effective_date: terminateDate,
        reason: terminateReason,
      });
      setTerminateTarget(null);
      setFeedback({ type: 'success', text: `Sewa ${terminateTarget.tenant_name} telah diakhiri dan kamar kembali tersedia.` });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.error || 'Gagal mengakhiri sewa' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartChat = async (tenant) => {
    if (!tenant.tenant_id) return;
    try {
      const res = await api.post('/conversations', {
        kos_id: tenant.kos_id,
        recipient_id: tenant.tenant_id,
      });
      if (res.data?.conversation?.id) {
        navigate(`/conversations?id=${res.data.conversation.id}`);
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Gagal membuka percakapan');
    }
  };

  const handleExportCsv = () => {
    exportToCsv(
      `daftar-penghuni-jejakos-${todayIso()}.csv`,
      ['ID Sewa', 'Nama Penghuni', 'Kontak', 'Kos', 'Kamar', 'Tarif', 'Periode', 'Sumber', 'Tanggal Mulai', 'Tanggal Selesai', 'Status'],
      filtered.map((t) => [
        t.id,
        t.tenant_name || '-',
        t.tenant_phone || t.tenant_email || '-',
        t.kos_name,
        t.room_number || `Kamar #${t.room_id}`,
        t.room_price,
        t.pay_period,
        SOURCE_LABELS[t.source] || t.source,
        t.check_in_date || '-',
        t.check_out_date || '-',
        STATUS_LABEL[t.status] || t.status,
      ])
    );
  };

  return (
    <div className="flex-1 bg-[#f5f7f3] py-8">
      <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="jk-label mb-1">Manajemen Penghuni & Sewa (M4)</p>
            <h1 className="font-[family-name:var(--font-display)] text-3xl text-[#18352f]">
              Penghuni & Riwayat Sewa
            </h1>
            <p className="mt-1 text-sm text-[#60736d]">
              Pantau penghuni aktif dari platform maupun pencatatan manual, serta kelola perpanjangan atau pengakhiran sewa.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 rounded-[14px] border border-[#dce7e1] bg-white px-4 py-2.5 text-xs font-bold text-[#31564c] hover:border-[#1f6b58]"
            >
              <FiDownload className="h-4 w-4" />
              Ekspor CSV
            </button>
            <button
              type="button"
              onClick={handleOpenManual}
              disabled={kosList.length === 0}
              className="inline-flex items-center gap-2 rounded-[14px] bg-[#1f6b58] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#18352f] disabled:opacity-50"
            >
              <FiPlus className="h-4 w-4" />
              Catat Penghuni Manual
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="jk-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#60736d]">Penghuni Aktif</p>
            <p className="mt-1 text-2xl font-bold text-[#1f6b58]">{counts.active}</p>
            <p className="text-[10px] text-[#60736d]">Sedang menghuni</p>
          </div>
          <div className="jk-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#60736d]">Sewa Manual</p>
            <p className="mt-1 text-2xl font-bold text-[#18352f]">{counts.manual}</p>
            <p className="text-[10px] text-[#60736d]">Penghuni offline aktif</p>
          </div>
          <div className="jk-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#60736d]">Riwayat Selesai</p>
            <p className="mt-1 text-2xl font-bold text-[#60736d]">{counts.completed}</p>
            <p className="text-[10px] text-[#60736d]">Telah check-out</p>
          </div>
          <div className="jk-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#60736d]">Total Catatan Sewa</p>
            <p className="mt-1 text-2xl font-bold text-[#18352f]">{counts.all}</p>
            <p className="text-[10px] text-[#60736d]">Semua periode</p>
          </div>
        </div>

        {feedback.text && (
          <div className={`flex items-center justify-between rounded-2xl border p-4 text-xs font-semibold ${feedback.type === 'success' ? 'border-[#b9d5c7] bg-[#e6eee9] text-[#18352f]' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback({ type: '', text: '' })} aria-label="Tutup">
              <FiX className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Filter Bar */}
        <div className="jk-card flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {[
              ['active', 'Aktif'],
              ['accepted', 'Menunggu Check-in'],
              ['completed', 'Riwayat Selesai'],
              ['all', 'Semua'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setStatusFilter(id)}
                className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                  statusFilter === id ? 'bg-[#1f6b58] text-white' : 'text-[#60736d] hover:bg-[#e6eee9]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {kosList.length > 0 && (
              <select
                value={kosFilter}
                onChange={(e) => setKosFilter(e.target.value)}
                className="rounded-xl border border-[#dce7e1] bg-white px-3 py-2 text-xs text-[#18352f]"
              >
                <option value="">Semua Kos</option>
                {kosList.map((k) => (
                  <option key={k.id} value={k.id}>{k.name}</option>
                ))}
              </select>
            )}
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="rounded-xl border border-[#dce7e1] bg-white px-3 py-2 text-xs text-[#18352f]"
            >
              <option value="">Semua Sumber</option>
              <option value="platform">Platform JeJakos</option>
              <option value="manual">Catat Manual</option>
            </select>
            <div className="relative">
              <FiSearch className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#60736d]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, kamar, HP..."
                className="w-full rounded-xl border border-[#dce7e1] bg-white py-2 pl-8 pr-3 text-xs sm:w-52"
              />
            </div>
          </div>
        </div>

        {/* List */}
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#1f6b58] border-t-transparent" />
          </div>
        ) : error ? (
          <div className="jk-card p-8 text-center text-sm text-rose-700">{error}</div>
        ) : filtered.length === 0 ? (
          <div className="jk-card border-dashed p-12 text-center">
            <FiUsers className="mx-auto h-10 w-10 text-[#91a69d]" />
            <h3 className="mt-3 text-sm font-bold text-[#18352f]">Belum Ada Data Penghuni</h3>
            <p className="mt-1 text-xs text-[#60736d]">
              Penghuni aktif akan muncul otomatis setelah pemesanan dibayar, atau Anda bisa mencatat penghuni offline dengan tombol "Catat Penghuni Manual".
            </p>
          </div>
        ) : (
          <div className="grid gap-4">
            {filtered.map((t) => {
              const waUrl = t.tenant_phone
                ? `https://wa.me/${t.tenant_phone.replace(/^0/, '62').replace(/[^0-9]/g, '')}`
                : null;
              return (
                <div key={t.id} className="jk-card p-5">
                  <div className="flex flex-col justify-between gap-2 border-b border-[#dce7e1] pb-3 sm:flex-row sm:items-center">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-extrabold text-[#18352f]">Sewa #{t.id}</span>
                      <span className="rounded-md bg-[#f5efe4] px-2 py-0.5 text-[10px] font-bold text-[#c9784a]">
                        {SOURCE_LABELS[t.source] || t.source}
                      </span>
                      {t.unpaid_invoices_count > 0 && (
                        <Link to="/dashboard?tab=invoices" className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 hover:underline">
                          {t.unpaid_invoices_count} tagihan belum lunas
                        </Link>
                      )}
                    </div>
                    <span className={`inline-flex items-center gap-1 self-start rounded-full border px-3 py-1 text-[11px] font-bold sm:self-auto ${STATUS_BADGE[t.status] || 'bg-slate-100 text-slate-700'}`}>
                      <FiUserCheck className="h-3.5 w-3.5" />
                      {STATUS_LABEL[t.status] || t.status}
                    </span>
                  </div>

                  <div className="mt-4 grid gap-4 md:grid-cols-3">
                    <div className="text-xs">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#60736d]">Penghuni</p>
                      <p className="mt-1 text-sm font-bold text-[#18352f]">{t.tenant_name || 'Penghuni'}</p>
                      <p className="mt-0.5 text-[#60736d]">{t.tenant_phone || 'No. HP belum diisi'}</p>
                      {t.tenant_email && <p className="text-[#60736d]">{t.tenant_email}</p>}
                    </div>

                    <div className="text-xs">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#60736d]">Kamar & Periode</p>
                      <p className="mt-1 font-bold text-[#18352f]">
                        <FiHome className="mr-1 inline h-3.5 w-3.5 text-[#1f6b58]" />
                        {t.kos_name} · {t.room_number || `Kamar #${t.room_id}`}
                      </p>
                      <p className="mt-0.5 font-extrabold text-[#1f6b58]">
                        {formatCurrency(t.room_price)} / {t.pay_period}
                      </p>
                      <p className="mt-1 text-[#60736d]">
                        <FiCalendar className="mr-1 inline h-3.5 w-3.5" />
                        Mulai: <strong>{t.check_in_date || '-'}</strong>
                        {t.check_out_date && <> · Selesai: <strong>{t.check_out_date}</strong></>}
                      </p>
                      {t.end_reason && (
                        <p className="mt-1 text-[11px] italic text-[#60736d]">Alasan selesai: {t.end_reason}</p>
                      )}
                    </div>

                    <div className="flex flex-col justify-between gap-2 text-xs">
                      {t.status === 'active' && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setExtendTarget(t);
                              setExtendDate(t.check_out_date || todayIso());
                              setExtendNotes('');
                              setExtendCreateInvoice(true);
                            }}
                            className="flex-1 rounded-xl border border-[#b9d5c7] bg-[#e6eee9] px-3 py-2 font-bold text-[#1f6b58] hover:bg-[#dce7e1]"
                          >
                            Perpanjang Sewa
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setTerminateTarget(t);
                              setTerminateDate(todayIso());
                              setTerminateReason('Masa sewa selesai sesuai kesepakatan');
                            }}
                            className="flex-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-bold text-rose-700 hover:bg-rose-100"
                          >
                            <FiFlag className="mr-1 inline h-3.5 w-3.5" />
                            Akhiri Sewa
                          </button>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2">
                        {t.tenant_id && (
                          <button
                            type="button"
                            onClick={() => handleStartChat(t)}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-[#dce7e1] bg-white px-3 py-2 font-bold text-[#31564c] hover:bg-[#e6eee9]"
                          >
                            <FiMessageCircle className="h-3.5 w-3.5" />
                            Chat
                          </button>
                        )}
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex flex-1 items-center justify-center rounded-xl bg-[#1f6b58] px-3 py-2 font-bold text-white hover:bg-[#18352f]"
                          >
                            WhatsApp
                          </a>
                        )}
                        <Link
                          to="/dashboard?tab=invoices"
                          className="inline-flex flex-1 items-center justify-center rounded-xl border border-[#dce7e1] bg-[#f5efe4] px-3 py-2 font-bold text-[#18352f] hover:bg-[#e6eee9]"
                        >
                          Tagihan
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Catat Penghuni Manual (M4.3) */}
      {manualOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="my-auto max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#dce7e1] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#dce7e1] pb-3">
              <div>
                <h2 className="text-base font-bold text-[#18352f]">Catat Penghuni Manual (Offline)</h2>
                <p className="text-xs text-[#60736d]">Untuk penyewa yang datang langsung tanpa memesan lewat aplikasi.</p>
              </div>
              <button type="button" onClick={() => setManualOpen(false)} aria-label="Tutup" className="rounded-lg p-1.5 text-[#60736d] hover:bg-[#e6eee9]">
                <FiX className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateManual} className="mt-4 space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block font-bold text-[#18352f]">
                  Pilih Kos <span className="text-rose-500">*</span>
                  <select
                    value={manualKosId}
                    onChange={(e) => setManualKosId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#dce7e1] bg-white px-3 py-2 text-xs font-medium"
                    required
                  >
                    {kosList.map((k) => (
                      <option key={k.id} value={k.id}>{k.name}</option>
                    ))}
                  </select>
                </label>

                <label className="block font-bold text-[#18352f]">
                  Kamar Tersedia <span className="text-rose-500">*</span>
                  <select
                    value={manualForm.room_id}
                    onChange={(e) => setManualForm({ ...manualForm, room_id: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#dce7e1] bg-white px-3 py-2 text-xs font-medium"
                    required
                  >
                    {availableRooms.length === 0 ? (
                      <option value="">Tidak ada kamar tersedia</option>
                    ) : (
                      availableRooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.room_number || `Kamar #${r.id}`} — {formatCurrency(r.price)}/{r.pay_period}
                        </option>
                      ))
                    )}
                  </select>
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block font-bold text-[#18352f]">
                  Nama Penghuni <span className="text-rose-500">*</span>
                  <input
                    type="text"
                    required
                    value={manualForm.tenant_name}
                    onChange={(e) => setManualForm({ ...manualForm, tenant_name: e.target.value })}
                    placeholder="Nama lengkap penghuni"
                    className="mt-1 w-full rounded-xl border border-[#dce7e1] px-3 py-2 text-xs font-normal"
                  />
                </label>
                <label className="block font-bold text-[#18352f]">
                  Nomor HP / WhatsApp
                  <input
                    type="tel"
                    value={manualForm.tenant_phone}
                    onChange={(e) => setManualForm({ ...manualForm, tenant_phone: e.target.value })}
                    placeholder="0812..."
                    className="mt-1 w-full rounded-xl border border-[#dce7e1] px-3 py-2 text-xs font-normal"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block font-bold text-[#18352f]">
                  Tanggal Mulai Huni <span className="text-rose-500">*</span>
                  <input
                    type="date"
                    required
                    value={manualForm.check_in_date}
                    onChange={(e) => setManualForm({ ...manualForm, check_in_date: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#dce7e1] px-3 py-2 text-xs font-normal"
                  />
                </label>
                <label className="block font-bold text-[#18352f]">
                  Perkiraan Selesai (Opsional)
                  <input
                    type="date"
                    value={manualForm.check_out_date}
                    onChange={(e) => setManualForm({ ...manualForm, check_out_date: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#dce7e1] px-3 py-2 text-xs font-normal"
                  />
                </label>
              </div>

              <label className="block font-bold text-[#18352f]">
                Catatan
                <textarea
                  rows={2}
                  value={manualForm.notes}
                  onChange={(e) => setManualForm({ ...manualForm, notes: e.target.value })}
                  placeholder="Contoh: Mahasiswa UNJA, bayar tunai awal bulan"
                  className="mt-1 w-full rounded-xl border border-[#dce7e1] px-3 py-2 text-xs font-normal"
                />
              </label>

              <div className="space-y-2 rounded-2xl bg-[#f5f7f3] p-3.5">
                <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#18352f]">
                  <input
                    type="checkbox"
                    checked={manualForm.create_initial_invoice}
                    onChange={(e) => setManualForm({ ...manualForm, create_initial_invoice: e.target.checked })}
                    className="rounded text-[#1f6b58]"
                  />
                  Terbitkan tagihan sewa awal di menu Tagihan
                </label>
                {manualForm.create_initial_invoice && (
                  <label className="ml-6 flex cursor-pointer items-center gap-2 text-[#31564c]">
                    <input
                      type="checkbox"
                      checked={manualForm.invoice_paid}
                      onChange={(e) => setManualForm({ ...manualForm, invoice_paid: e.target.checked })}
                      className="rounded text-[#1f6b58]"
                    />
                    Tandai tagihan awal langsung LUNAS (sudah bayar di tempat)
                  </label>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-[#dce7e1] pt-3">
                <button type="button" onClick={() => setManualOpen(false)} className="rounded-xl px-4 py-2 font-semibold text-[#60736d] hover:bg-[#e6eee9]">
                  Batal
                </button>
                <button type="submit" disabled={submitting || !manualForm.room_id} className="inline-flex items-center gap-1.5 rounded-xl bg-[#1f6b58] px-4 py-2 font-bold text-white hover:bg-[#18352f] disabled:opacity-50">
                  <FiCheckCircle className="h-3.5 w-3.5" />
                  {submitting ? 'Menyimpan...' : 'Simpan Penghuni'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Perpanjang Sewa (M4.4) */}
      {extendTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-[#dce7e1] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#dce7e1] pb-3">
              <h3 className="text-base font-bold text-[#18352f]">Perpanjang Sewa — {extendTarget.tenant_name}</h3>
              <button type="button" onClick={() => setExtendTarget(null)} aria-label="Tutup"><FiX className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleExtend} className="mt-4 space-y-4 text-xs">
              <label className="block font-bold text-[#18352f]">
                Tanggal Selesai Baru <span className="text-rose-500">*</span>
                <input
                  type="date"
                  required
                  value={extendDate}
                  onChange={(e) => setExtendDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#dce7e1] px-3 py-2"
                />
              </label>
              <label className="block font-bold text-[#18352f]">
                Catatan Perpanjangan
                <input
                  type="text"
                  value={extendNotes}
                  onChange={(e) => setExtendNotes(e.target.value)}
                  placeholder="Contoh: Perpanjang 1 bulan ke depan"
                  className="mt-1 w-full rounded-xl border border-[#dce7e1] px-3 py-2 font-normal"
                />
              </label>
              <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#18352f]">
                <input
                  type="checkbox"
                  checked={extendCreateInvoice}
                  onChange={(e) => setExtendCreateInvoice(e.target.checked)}
                />
                Terbitkan tagihan perpanjangan otomatis
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setExtendTarget(null)} className="rounded-xl px-4 py-2 font-semibold text-[#60736d]">Batal</button>
                <button type="submit" disabled={submitting} className="rounded-xl bg-[#1f6b58] px-4 py-2 font-bold text-white">
                  {submitting ? 'Memproses...' : 'Simpan Perpanjangan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Akhiri Sewa (M4.4) */}
      {terminateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-[#dce7e1] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#dce7e1] pb-3">
              <h3 className="text-base font-bold text-[#18352f]">Akhiri Sewa — {terminateTarget.tenant_name}</h3>
              <button type="button" onClick={() => setTerminateTarget(null)} aria-label="Tutup"><FiX className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleTerminate} className="mt-4 space-y-4 text-xs">
              <p className="rounded-xl bg-amber-50 p-3 text-amber-900">
                Mengakhiri sewa akan mengembalikan status kamar <strong>{terminateTarget.room_number}</strong> menjadi <strong>Tersedia</strong> dan menghentikan penagihan berikutnya.
              </p>
              <label className="block font-bold text-[#18352f]">
                Tanggal Efektif Berakhir <span className="text-rose-500">*</span>
                <input
                  type="date"
                  required
                  value={terminateDate}
                  onChange={(e) => setTerminateDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#dce7e1] px-3 py-2"
                />
              </label>
              <label className="block font-bold text-[#18352f]">
                Alasan Pengakhiran <span className="text-rose-500">*</span>
                <textarea
                  rows={2}
                  required
                  minLength={3}
                  value={terminateReason}
                  onChange={(e) => setTerminateReason(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#dce7e1] px-3 py-2 font-normal"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setTerminateTarget(null)} className="rounded-xl px-4 py-2 font-semibold text-[#60736d]">Batal</button>
                <button type="submit" disabled={submitting} className="rounded-xl bg-rose-700 px-4 py-2 font-bold text-white hover:bg-rose-800">
                  {submitting ? 'Memproses...' : 'Konfirmasi Akhiri Sewa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
