import { useState, useEffect, useCallback } from 'react';
import {
  FiAward,
  FiCheck,
  FiCheckCircle,
  FiClock,
  FiCreditCard,
  FiDownload,
  FiInfo,
  FiShield,
  FiX,
} from 'react-icons/fi';
import api from '../../services/api';
import { formatCurrency } from '../../utils/formatCurrency';
import { exportToCsv } from '../../utils/exportCsv';

const STATUS_META = {
  trial: { label: 'Uji Coba Gratis', cls: 'border-blue-200 bg-blue-50 text-blue-800' },
  active: { label: 'Aktif', cls: 'border-[#b9d5c7] bg-[#e6eee9] text-[#1f6b58]' },
  due: { label: 'Jatuh Tempo', cls: 'border-amber-200 bg-amber-50 text-amber-800' },
  grace: { label: 'Masa Tenggang (7 Hari)', cls: 'border-orange-200 bg-orange-50 text-orange-800' },
  inactive: { label: 'Nonaktif (Data Aman)', cls: 'border-rose-200 bg-rose-50 text-rose-800' },
};

const MATRIX_ROWS = [
  ['Listing kos & kamar, peta, percakapan', true, true, true, true],
  ['Pemesanan & pembayaran', true, true, true, true],
  ['Ulasan & tanggapan', true, true, true, true],
  ['Pencatatan penghuni', true, false, true, true],
  ['Tagihan otomatis & pengingat', true, false, true, true],
  ['Tiket pengaduan penyewa', true, false, true, true],
  ['Laporan ringkas okupansi & pendapatan', true, false, true, true],
  ['Multi-properti & ekspor laporan', true, false, false, true],
  ['Posisi dalam rekomendasi chatbot', 'Netral', 'Netral', 'Netral', 'Netral'],
];

export default function LanggananMitraPage() {
  const [plans, setPlans] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Checkout test-mode modal
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('qris');
  const [processing, setProcessing] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/mitra/subscription');
      setPlans(res.data?.plans || []);
      setSubscription(res.data?.subscription || null);
      setInvoices(res.data?.invoices || []);
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.error || 'Gagal memuat informasi langganan' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (!selectedPlan) return;
    setProcessing(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.post('/mitra/subscription/checkout', {
        plan_slug: selectedPlan.slug,
        payment_method: paymentMethod,
      });
      setSelectedPlan(null);
      setFeedback({ type: 'success', text: res.data?.message || 'Paket langganan berhasil diaktifkan.' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.error || 'Gagal memproses langganan' });
    } finally {
      setProcessing(false);
    }
  };

  // BR-04 & M9.6: Always allow partner to export their tenant & invoice data
  const handleExportSafeData = async (kind) => {
    try {
      const res = await api.get('/mitra/export/report');
      const today = new Date().toISOString().slice(0, 10);
      if (kind === 'tenants') {
        const list = res.data?.tenants || [];
        exportToCsv(
          `arsip-penghuni-jejakos-${today}.csv`,
          ['ID Sewa', 'Nama Penghuni', 'Kontak', 'Kos', 'Kamar', 'Tarif', 'Periode', 'Sumber', 'Mulai', 'Selesai', 'Status'],
          list.map((t) => [t.booking_id, t.tenant_name || '-', t.tenant_phone || t.tenant_email || '-', t.kos_name, t.room_number, t.price, t.pay_period, t.source, t.check_in_date, t.check_out_date || '-', t.status])
        );
      } else {
        const list = res.data?.invoices || [];
        exportToCsv(
          `arsip-tagihan-jejakos-${today}.csv`,
          ['ID Tagihan', 'Penghuni', 'Kos', 'Kamar', 'Jenis', 'Nominal', 'Terbayar', 'Jatuh Tempo', 'Status', 'Metode', 'Referensi'],
          list.map((i) => [i.invoice_id, i.tenant_name || '-', i.kos_name, i.room_number, i.invoice_type, i.amount, i.paid_amount, i.due_date, i.status, i.payment_method || '-', i.payment_ref || '-'])
        );
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.error || 'Gagal mengunduh arsip data' });
    }
  };

  if (loading) {
    return (
      <div className="flex flex-1 justify-center bg-[#f5f7f3] py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#1f6b58] border-t-transparent" />
      </div>
    );
  }

  const statusMeta = STATUS_META[subscription?.status] || STATUS_META.trial;

  return (
    <div className="flex-1 bg-[#f5f7f3] py-8">
      <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
        <div>
          <p className="jk-label mb-1">Langganan Mitra (M9 & §10)</p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl text-[#18352f]">
            Paket & Tagihan Langganan
          </h1>
          <p className="mt-1 text-sm text-[#60736d]">
            Kelola paket operasional mitra Anda. Rekomendasi chatbot ke pencari selalu netral dan tidak dipengaruhi paket langganan.
          </p>
        </div>

        {feedback.text && (
          <div className={`flex items-center justify-between rounded-2xl border p-4 text-xs font-semibold ${feedback.type === 'success' ? 'border-[#b9d5c7] bg-[#e6eee9] text-[#18352f]' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback({ type: '', text: '' })} aria-label="Tutup">
              <FiX className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Current Subscription Status Banner */}
        <section className="jk-card p-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#60736d]">Paket Saat Ini</span>
                <span className={`rounded-full border px-3 py-0.5 text-[11px] font-bold ${statusMeta.cls}`}>
                  {statusMeta.label}
                </span>
              </div>
              <h2 className="text-2xl font-extrabold text-[#18352f]">
                {subscription?.plan_name || 'Uji Coba Gratis'}
              </h2>
              <p className="text-xs text-[#60736d]">
                Mulai: <strong>{subscription?.started_at || '-'}</strong> · Jatuh Tempo:{' '}
                <strong>{subscription?.due_date || '-'}</strong>{' '}
                {subscription?.days_remaining !== undefined && (
                  <span className="ml-1 font-bold text-[#1f6b58]">
                    ({subscription.days_remaining >= 0 ? `${subscription.days_remaining} hari tersisa` : 'Melewati jatuh tempo'})
                  </span>
                )}
              </p>
              <p className="text-xs text-[#60736d]">
                Batas properti: <strong>{subscription?.max_properties || '-'} kos</strong> · Batas kamar:{' '}
                <strong>{subscription?.max_rooms || '-'} kamar</strong>
              </p>
            </div>

            <div className="rounded-2xl border border-[#dce7e1] bg-[#f5efe4] p-4 text-xs text-[#18352f] md:max-w-sm">
              <p className="flex items-center gap-1.5 font-bold text-[#1f6b58]">
                <FiShield className="h-4 w-4" /> Jaminan Anti Penyanderaan Data (BR-04)
              </p>
              <p className="mt-1 leading-relaxed text-[#60736d]">
                Data penghuni dan riwayat tagihan Anda tidak pernah dihapus bila masa langganan berakhir, dan selalu dapat diunduh kapan saja.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleExportSafeData('tenants')}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#dce7e1] bg-white px-3 py-1.5 font-bold text-[#31564c] hover:border-[#1f6b58]"
                >
                  <FiDownload className="h-3.5 w-3.5" />
                  Unduh Penghuni (CSV)
                </button>
                <button
                  type="button"
                  onClick={() => handleExportSafeData('invoices')}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#dce7e1] bg-white px-3 py-1.5 font-bold text-[#31564c] hover:border-[#1f6b58]"
                >
                  <FiDownload className="h-3.5 w-3.5" />
                  Unduh Tagihan (CSV)
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Plans Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#18352f]">Pilih Paket Langganan</h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-800 border border-amber-200">
              <FiInfo className="h-3.5 w-3.5" /> Mode Uji Pembayaran Aktif (R1)
            </span>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {plans.map((plan) => {
              const isCurrent = subscription?.plan_slug === plan.slug;
              const isTrial = plan.slug === 'trial';
              return (
                <div
                  key={plan.id}
                  className={`jk-card flex flex-col justify-between p-5 ${
                    isCurrent ? 'ring-2 ring-[#1f6b58]' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[#1f6b58]">
                        {plan.name}
                      </span>
                      {isCurrent && (
                        <span className="rounded-full bg-[#e6eee9] px-2.5 py-0.5 text-[10px] font-bold text-[#1f6b58]">
                          Paket Aktif
                        </span>
                      )}
                    </div>
                    <p className="mt-3 text-2xl font-extrabold text-[#18352f]">
                      {plan.price === 0 ? 'Gratis' : formatCurrency(plan.price)}
                      {plan.price > 0 && <span className="text-xs font-normal text-[#60736d]"> / bulan</span>}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#60736d]">{plan.description}</p>

                    <div className="mt-4 rounded-xl bg-[#f5f7f3] p-2.5 text-[11px] font-semibold text-[#31564c]">
                      Maks. {plan.max_properties} kos · {plan.max_rooms} kamar
                    </div>

                    <ul className="mt-4 space-y-2 text-xs text-[#31564c]">
                      {(plan.features || []).map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <FiCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1f6b58]" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 pt-3 border-t border-[#dce7e1]">
                    {isTrial ? (
                      <div className="py-2 text-center text-xs font-semibold text-[#60736d]">
                        Otomatis saat mendaftar
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPlan(plan);
                          setPaymentMethod('qris');
                        }}
                        className={`w-full rounded-[14px] px-4 py-2.5 text-xs font-bold transition ${
                          isCurrent
                            ? 'border border-[#1f6b58] bg-[#e6eee9] text-[#1f6b58] hover:bg-[#dce7e1]'
                            : 'bg-[#1f6b58] text-white hover:bg-[#18352f]'
                        }`}
                      >
                        {isCurrent ? 'Perpanjang Paket' : 'Pilih Paket Ini'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Comparison Matrix (PRD §10) */}
        <section className="jk-card overflow-hidden p-0">
          <div className="border-b border-[#dce7e1] px-6 py-4">
            <h2 className="text-sm font-bold text-[#18352f]">Matriks Fitur Paket Langganan</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="jk-table-header">
                  <th className="px-5 py-3 text-left">Fitur</th>
                  <th className="px-4 py-3 text-center">Uji Coba</th>
                  <th className="px-4 py-3 text-center">Dasar</th>
                  <th className="px-4 py-3 text-center">Profesional</th>
                  <th className="px-4 py-3 text-center">Skala Usaha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dce7e1]">
                {MATRIX_ROWS.map(([feat, ...cols]) => (
                  <tr key={feat} className="hover:bg-[#f5f7f3]">
                    <td className="px-5 py-3 font-semibold text-[#18352f]">{feat}</td>
                    {cols.map((val, idx) => (
                      <td key={idx} className="px-4 py-3 text-center">
                        {typeof val === 'boolean' ? (
                          val ? (
                            <span className="font-bold text-[#1f6b58]">✓</span>
                          ) : (
                            <span className="text-[#91a69d]">—</span>
                          )
                        ) : (
                          <span className="rounded-full bg-[#e6eee9] px-2 py-0.5 text-[10px] font-bold text-[#1f6b58]">
                            {val}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Subscription Invoice History (M9.5) */}
        <section className="jk-card overflow-hidden p-0">
          <div className="border-b border-[#dce7e1] px-6 py-4">
            <h2 className="text-sm font-bold text-[#18352f]">Riwayat Pembayaran Langganan</h2>
          </div>
          {invoices.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#60736d]">
              Belum ada riwayat tagihan langganan berbayar.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="jk-table-header">
                    <th className="px-5 py-3 text-left">ID</th>
                    <th className="px-5 py-3 text-left">Paket</th>
                    <th className="px-5 py-3 text-left">Nominal</th>
                    <th className="px-5 py-3 text-left">Metode & Referensi</th>
                    <th className="px-5 py-3 text-left">Status</th>
                    <th className="px-5 py-3 text-left">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#dce7e1]">
                  {invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="px-5 py-3 font-bold text-[#18352f]">#{inv.id}</td>
                      <td className="px-5 py-3 font-semibold text-[#18352f]">{inv.plan_name}</td>
                      <td className="px-5 py-3 font-bold text-[#1f6b58]">{formatCurrency(inv.amount)}</td>
                      <td className="px-5 py-3 text-[#60736d]">
                        {inv.payment_method?.toUpperCase() || '-'} · {inv.payment_ref || '-'}
                      </td>
                      <td className="px-5 py-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#e6eee9] px-2.5 py-0.5 text-[10px] font-bold text-[#1f6b58]">
                          <FiCheckCircle className="h-3 w-3" /> {inv.status === 'paid' ? 'Lunas' : 'Menunggu'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-[#60736d]">
                        {inv.paid_at ? new Date(inv.paid_at).toLocaleDateString('id-ID') : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Test-mode Checkout Modal (M9.3) */}
      {selectedPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-[#dce7e1] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#dce7e1] pb-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-[#18352f]">
                <FiAward className="h-5 w-5 text-[#1f6b58]" />
                Konfirmasi Paket {selectedPlan.name}
              </h3>
              <button type="button" onClick={() => setSelectedPlan(null)} aria-label="Tutup">
                <FiX className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCheckout} className="mt-4 space-y-4 text-xs">
              <div className="rounded-2xl border border-[#b9d5c7] bg-[#e6eee9]/60 p-4">
                <div className="flex justify-between">
                  <span className="text-[#31564c]">Paket dipilih</span>
                  <strong className="text-[#18352f]">{selectedPlan.name}</strong>
                </div>
                <div className="mt-1 flex justify-between">
                  <span className="text-[#31564c]">Biaya langganan (30 hari)</span>
                  <strong className="text-base text-[#1f6b58]">{formatCurrency(selectedPlan.price)}</strong>
                </div>
              </div>

              <div className="space-y-2">
                <span className="block font-bold text-[#18352f]">Pilih Metode Pembayaran (Mode Uji)</span>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ['qris', 'QRIS Instan'],
                    ['transfer', 'Transfer Bank / VA'],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPaymentMethod(id)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 font-bold ${
                        paymentMethod === id
                          ? 'border-[#1f6b58] bg-[#1f6b58] text-white'
                          : 'border-[#dce7e1] bg-white text-[#31564c]'
                      }`}
                    >
                      <FiCreditCard className="h-3.5 w-3.5" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <p className="flex items-start gap-1.5 text-[11px] text-[#60736d]">
                <FiClock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Pada rilis purwarupa (R1), pembayaran langganan berjalan dalam mode uji dan paket langsung aktif tanpa menarik saldo asli.
              </p>

              <div className="flex justify-end gap-2 border-t border-[#dce7e1] pt-3">
                <button type="button" onClick={() => setSelectedPlan(null)} className="rounded-xl px-4 py-2 font-semibold text-[#60736d]">
                  Batal
                </button>
                <button type="submit" disabled={processing} className="rounded-xl bg-[#1f6b58] px-4 py-2 font-bold text-white hover:bg-[#18352f] disabled:opacity-50">
                  {processing ? 'Memproses...' : 'Bayar & Aktifkan (Mode Uji)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
