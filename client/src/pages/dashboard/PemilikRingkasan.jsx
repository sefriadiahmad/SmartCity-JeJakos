import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiAlertTriangle, FiAward, FiDownload, FiMessageSquare, FiStar } from 'react-icons/fi';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend, AreaChart, Area } from 'recharts';
import useAuth from '../../hooks/useAuth';
import api from '../../services/api';
import { formatCurrency } from '../../utils/formatCurrency';
import { exportToCsv } from '../../utils/exportCsv';

const STATUS_COLORS = {
  pending: '#d4860b', accepted: '#4a7c9b', active: '#1f6b58',
  completed: '#60736d', rejected: '#b84c4c', cancelled: '#91a69d',
};
const INVOICE_COLORS = { unpaid: '#d4860b', paid: '#1f6b58', overdue: '#b84c4c' };
const INVOICE_LABELS = { unpaid: 'Belum Bayar', paid: 'Lunas', overdue: 'Tertunggak' };
const BOOKING_LABELS = {
  pending: 'Pending', accepted: 'Diterima', active: 'Aktif',
  completed: 'Selesai', rejected: 'Ditolak', cancelled: 'Dibatalkan',
};

function formatMonth(ym) {
  if (!ym) return '';
  const [y, m] = ym.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${months[Number(m) - 1]} ${y.slice(2)}`;
}

export default function PemilikRingkasan() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/kos/owner-dashboard'),
      api.get('/mitra/overview').catch(() => ({ data: null })),
    ])
      .then(([dashRes, ovRes]) => {
        if (!active) return;
        setData(dashRes.data);
        setOverview(ovRes.data);
      })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  if (loading) {
    return (
      <div className="flex-1 bg-[var(--jk-surface)] py-20 flex justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-4 border-[#1f6b58] border-t-transparent" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex-1 bg-[var(--jk-surface)] py-20 text-center text-sm text-[#60736d]">
        Gagal memuat data ringkasan.
      </div>
    );
  }

  // Derived stats
  const pendingBookings = (data.bookingsByStatus || []).find((b) => b.status === 'pending')?.count || 0;
  const activeBookings = (data.bookingsByStatus || []).find((b) => b.status === 'active')?.count || 0;
  const totalBookings = (data.bookingsByStatus || []).reduce((s, b) => s + Number(b.count), 0);

  const overdueInvoices = (data.invoicesByStatus || []).find((i) => i.status === 'overdue');
  const unpaidInvoices = (data.invoicesByStatus || []).find((i) => i.status === 'unpaid');
  const overdueAmount = Number(overdueInvoices?.total_amount || 0);
  const unpaidAmount = Number(unpaidInvoices?.total_amount || 0);

  const occupancyRate = data.totalRooms > 0
    ? Math.round((data.occupiedRooms / data.totalRooms) * 100)
    : 0;

  // Chart data
  const bookingsByStatus = (data.bookingsByStatus || []).map((b) => ({
    name: BOOKING_LABELS[b.status] || b.status,
    value: Number(b.count),
    fill: STATUS_COLORS[b.status] || '#94a3b8',
  }));

  const invoicesByStatus = (data.invoicesByStatus || []).map((i) => ({
    name: INVOICE_LABELS[i.status] || i.status,
    value: Number(i.count),
    fill: INVOICE_COLORS[i.status] || '#94a3b8',
  }));

  const monthlyRevenue = (data.monthlyRevenue || []).map((r) => ({
    month: formatMonth(r.month),
    pendapatan: Number(r.revenue),
  }));

  // Merge monthly bookings trend
  const monthSet = new Set();
  (data.monthlyBookings || []).forEach((r) => monthSet.add(r.month));
  (data.monthlyRevenue || []).forEach((r) => monthSet.add(r.month));
  const trendData = [...monthSet].sort().map((m) => ({
    month: formatMonth(m),
    pesanan: (data.monthlyBookings || []).find((r) => r.month === m)?.count || 0,
    pendapatan: Number((data.monthlyRevenue || []).find((r) => r.month === m)?.revenue || 0),
  }));

  const roomsPie = [
    { name: 'Tersedia', value: data.availableRooms || 0 },
    { name: 'Terisi', value: data.occupiedRooms || 0 },
  ];

  const kosOccupancy = (data.kosOccupancy || []).map((k) => ({
    name: k.name.length > 18 ? k.name.slice(0, 18) + '...' : k.name,
    terisi: Number(k.total_rooms) - Number(k.available_rooms),
    tersedia: Number(k.available_rooms),
  }));

  const handleExportReport = () => {
    const today = new Date().toISOString().slice(0, 10);
    exportToCsv(
      `laporan-okupansi-kos-${today}.csv`,
      ['Nama Kos', 'Total Kamar', 'Kamar Terisi', 'Kamar Tersedia', 'Okupansi (%)'],
      (data.kosOccupancy || []).map((k) => {
        const tot = Number(k.total_rooms || 0);
        const avail = Number(k.available_rooms || 0);
        const occ = tot - avail;
        const pct = tot > 0 ? Math.round((occ / tot) * 100) : 0;
        return [k.name, tot, occ, avail, `${pct}%`];
      })
    );
  };

  return (
    <div className="flex-1 bg-[#f5f7f3] py-8">
      <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
        {/* Welcome */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="jk-label mb-2">Ringkasan mitra pemilik kos</p><h1 className="font-[family-name:var(--font-display)] text-3xl text-[#18352f] sm:text-4xl">
              Selamat Datang Kembali, {user?.name || 'Pemilik'}
            </h1>
            <p className="text-xs sm:text-sm text-[#60736d] mt-1">
              Berikut ringkasan usaha kos, pesanan, tagihan, pengaduan, dan langganan Anda saat ini.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportReport}
            className="inline-flex items-center gap-2 self-start rounded-[14px] border border-[#dce7e1] bg-white px-4 py-2.5 text-xs font-bold text-[#31564c] shadow-xs hover:border-[#1f6b58]"
          >
            <FiDownload className="h-4 w-4" />
            Ekspor Laporan Okupansi (CSV)
          </button>
        </div>

        {/* Unapproved Banner */}
        {user?.role === 'pemilik' && !user?.is_approved && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-start gap-3">
              <FiAlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <p className="font-bold text-sm">Akun Dalam Verifikasi Admin</p>
                <p className="mt-0.5">Akun pemilik Anda sedang ditinjau. Lengkapi profil usaha & dokumen verifikasi agar listing kos segera dipublikasikan.</p>
              </div>
            </div>
            <Link to="/mitra/verifikasi" className="shrink-0 rounded-xl bg-amber-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-800">
              Lengkapi Verifikasi →
            </Link>
          </div>
        )}

        {/* M1.4 Onboarding Checklist */}
        {overview?.onboarding && !overview.onboarding.isComplete && (
          <div className="jk-card p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#18352f]">Panduan Awal Mitra ({overview.onboarding.completedCount}/{overview.onboarding.totalSteps})</h2>
                <p className="text-xs text-[#60736d]">Lengkapi 4 langkah ini agar kos pertama Anda siap menerima pemesanan.</p>
              </div>
              <Link to="/mitra/verifikasi" className="text-xs font-bold text-[#1f6b58] hover:underline">Buka Detail →</Link>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {overview.onboarding.steps.map((s, idx) => (
                <Link key={s.id} to={s.link} className={`flex items-center gap-2 rounded-xl border p-3 text-xs ${s.done ? 'border-[#b9d5c7] bg-[#e6eee9]/50 text-[#18352f]' : 'border-[#dce7e1] bg-white text-[#60736d] hover:border-[#1f6b58]'}`}>
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${s.done ? 'bg-[#1f6b58] text-white' : 'bg-[#f5efe4] text-[#c9784a]'}`}>{s.done ? '✓' : idx + 1}</span>
                  <span className="font-semibold">{s.title}</span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* M8.1 Additional Mitra Strip: Complaints, Reviews, Subscription */}
        {overview && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Link to="/complaints" className="jk-card jk-card-interactive flex items-center justify-between p-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#60736d]">Tiket Pengaduan</p>
                <p className="mt-1 text-xl font-bold text-[#18352f]">{overview.openComplaints} <span className="text-xs font-normal text-[#60736d]">perlu ditangani</span></p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f5efe4] text-[#c9784a]"><FiMessageSquare className="h-5 w-5" /></span>
            </Link>
            <Link to="/mitra/ulasan" className="jk-card jk-card-interactive flex items-center justify-between p-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#60736d]">Ulasan Penghuni</p>
                <p className="mt-1 text-xl font-bold text-[#18352f]">{overview.unrepliedReviews} <span className="text-xs font-normal text-[#60736d]">belum ditanggapi</span></p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fef6e6] text-[#d4860b]"><FiStar className="h-5 w-5" /></span>
            </Link>
            <Link to="/mitra/langganan" className="jk-card jk-card-interactive flex items-center justify-between p-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#60736d]">Langganan Mitra</p>
                <p className="mt-1 text-base font-bold text-[#1f6b58]">{overview.subscription?.plan_name || 'Uji Coba Gratis'}</p>
                <p className="text-[10px] text-[#60736d]">Jatuh tempo: {overview.subscription?.due_date || '-'}</p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e6eee9] text-[#1f6b58]"><FiAward className="h-5 w-5" /></span>
            </Link>
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <Link to="/dashboard" className="jk-card jk-card-interactive p-4">
            <p className="text-[11px] font-semibold text-[#60736d] uppercase tracking-wider">Total Kos</p>
            <p className="text-xl font-bold text-[#18352f] mt-1">{data.totalKos}</p>
            <p className="text-[10px] text-[#91a69d] mt-0.5">Properti terdaftar</p>
          </Link>

          <Link to="/dashboard" className="jk-card jk-card-interactive p-4">
            <p className="text-[11px] font-semibold text-[#60736d] uppercase tracking-wider">Total Kamar</p>
            <p className="text-xl font-bold text-[#18352f] mt-1">{data.totalRooms}</p>
            <p className="text-[10px] text-[#91a69d] mt-0.5">Okupansi {occupancyRate}%</p>
          </Link>

          <Link to="/dashboard?tab=bookings" className={`p-4 rounded-2xl border shadow-xs hover:shadow-md transition ${pendingBookings > 0 ? 'bg-amber-50/50 border-amber-200' : 'bg-white border-slate-200'}`}>
            <p className={`text-[11px] font-semibold uppercase tracking-wider ${pendingBookings > 0 ? 'text-amber-800' : 'text-slate-500'}`}>Pesanan Pending</p>
            <p className={`text-xl font-bold mt-1 ${pendingBookings > 0 ? 'text-amber-700' : 'text-slate-900'}`}>{pendingBookings}</p>
            <p className={`text-[10px] mt-0.5 ${pendingBookings > 0 ? 'text-amber-600' : 'text-slate-400'}`}>{pendingBookings > 0 ? 'Perlu ditanggapi' : 'Tidak ada pending'}</p>
          </Link>

          <Link to="/dashboard?tab=bookings" className="jk-card jk-card-interactive p-4">
            <p className="text-[11px] font-semibold text-[#60736d] uppercase tracking-wider">Penyewa Aktif</p>
            <p className="text-xl font-bold text-[#18352f] mt-1">{activeBookings}</p>
            <p className="text-[10px] text-[#91a69d] mt-0.5">Sedang menghuni</p>
          </Link>

          <div className="p-4 bg-[#e6eee9]/50 rounded-2xl border border-[#b9d5c7] shadow-xs">
            <p className="text-[11px] font-semibold text-[#1f6b58] uppercase tracking-wider">Total Pendapatan</p>
            <p className="text-xl font-bold text-[#1f6b58] mt-1">{formatCurrency(data.totalRevenue)}</p>
            <p className="text-[10px] text-[#78a96b] mt-0.5">Sudah dibayar</p>
          </div>

          <Link to="/dashboard?tab=invoices" className={`p-4 rounded-2xl border shadow-xs hover:shadow-md transition ${overdueAmount > 0 ? 'bg-red-50/50 border-red-200' : 'bg-white border-slate-200'}`}>
            <p className={`text-[11px] font-semibold uppercase tracking-wider ${overdueAmount > 0 ? 'text-red-800' : 'text-slate-500'}`}>Tertunggak</p>
            <p className={`text-xl font-bold mt-1 ${overdueAmount > 0 ? 'text-red-700' : 'text-slate-900'}`}>{formatCurrency(overdueAmount)}</p>
            <p className={`text-[10px] mt-0.5 ${overdueAmount > 0 ? 'text-red-600' : 'text-slate-400'}`}>{overdueAmount > 0 ? 'Perlu follow-up' : 'Tidak ada tunggakan'}</p>
          </Link>
        </div>

        {/* Charts Row 1: Revenue Trend + Occupancy */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Revenue Trend */}
          <div className="lg:col-span-2 jk-chart-card">
            <h3 className="text-sm font-bold text-[#18352f] mb-4">Tren Pendapatan (6 Bulan Terakhir)</h3>
            {monthlyRevenue.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={monthlyRevenue}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => v >= 1000000 ? `${(v / 1000000).toFixed(1)}jt` : v >= 1000 ? `${(v / 1000).toFixed(0)}rb` : v} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 12 }} formatter={(v) => formatCurrency(v)} />
                  <Area type="monotone" dataKey="pendapatan" name="Pendapatan" stroke="var(--jk-chart-1)" fill="var(--jk-chart-1)" fillOpacity={0.15} strokeWidth={2} dot={{ r: 4 }} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-xs text-[#91a69d] py-12 text-center">Belum ada data pendapatan</p>
            )}
          </div>

          {/* Room Occupancy Pie */}
          <div className="jk-card p-5">
            <h3 className="text-sm font-bold text-[#18352f] mb-4">Ketersediaan Kamar</h3>
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={roomsPie} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value" label={({ name, value }) => `${name} (${value})`} labelLine={false}>
                  <Cell fill="var(--jk-chart-1)" />
                  <Cell fill="var(--jk-border)" />
                </Pie>
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 12 }} />
              </PieChart>
            </ResponsiveContainer>
            <p className="text-center text-xs text-[#60736d] mt-1">Tingkat okupansi: <strong className="text-[#18352f]">{occupancyRate}%</strong></p>
          </div>
        </div>

        {/* Charts Row 2: Bookings Trend + Booking Status + Invoice Status */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Bookings Trend */}
          <div className="jk-card p-5">
            <h3 className="text-sm font-bold text-[#18352f] mb-4">Tren Pesanan (6 Bulan)</h3>
            {trendData.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 12 }} />
                  <Line type="monotone" dataKey="pesanan" name="Pesanan" stroke="var(--jk-chart-4)" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-xs text-[#91a69d] py-12 text-center">Belum ada data</p>
            )}
          </div>

          {/* Booking Status Pie */}
          <div className="jk-card p-5">
            <h3 className="text-sm font-bold text-[#18352f] mb-4">Status Pesanan</h3>
            {bookingsByStatus.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={bookingsByStatus} cx="50%" cy="50%" outerRadius={70} dataKey="value" label={({ name, value }) => `${name} (${value})`} labelLine={false}>
                    {bookingsByStatus.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-xs text-[#91a69d] py-12 text-center">Belum ada pesanan</p>
            )}
            <p className="text-center text-xs text-[#60736d] mt-1">Total: <strong>{totalBookings}</strong> pesanan</p>
          </div>

          {/* Invoice Status Pie */}
          <div className="jk-card p-5">
            <h3 className="text-sm font-bold text-[#18352f] mb-4">Status Tagihan</h3>
            {invoicesByStatus.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={invoicesByStatus} cx="50%" cy="50%" outerRadius={70} dataKey="value" label={({ name, value }) => `${name} (${value})`} labelLine={false}>
                    {invoicesByStatus.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-xs text-[#91a69d] py-12 text-center">Belum ada tagihan</p>
            )}
            {(unpaidAmount > 0 || overdueAmount > 0) && (
              <div className="text-center text-[10px] text-slate-500 mt-1 space-x-3">
                {unpaidAmount > 0 && <span>Belum bayar: <strong className="text-[var(--jk-rating)]">{formatCurrency(unpaidAmount)}</strong></span>}
                {overdueAmount > 0 && <span>Tertunggak: <strong className="text-[var(--jk-danger)]">{formatCurrency(overdueAmount)}</strong></span>}
              </div>
            )}
          </div>
        </div>

        {/* Occupancy per Kos Bar Chart */}
        {kosOccupancy.length > 0 && (
          <div className="jk-card p-5">
            <h3 className="text-sm font-bold text-[#18352f] mb-4">Okupansi per Properti Kos</h3>
            <ResponsiveContainer width="100%" height={Math.max(160, kosOccupancy.length * 40)}>
              <BarChart data={kosOccupancy} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={140} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="terisi" name="Terisi" stackId="a" fill="var(--jk-chart-1)" radius={[0, 0, 0, 0]} />
                <Bar dataKey="tersedia" name="Tersedia" stackId="a" fill="var(--jk-border)" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Preview Tables */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Latest Bookings */}
          <div className="jk-chart-card overflow-hidden p-0">
            <div className="px-5 py-4 border-b border-[#dce7e1] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#18352f]">Pesanan Terbaru</h3>
              <Link to="/dashboard?tab=bookings" className="text-xs font-semibold text-[#1f6b58] hover:underline">Lihat Semua →</Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="jk-table-header">
                    <th className="py-2.5 px-4 text-left">Penyewa</th>
                    <th className="py-2.5 px-4 text-left">Kos / Kamar</th>
                    <th className="py-2.5 px-4 text-left">Status</th>
                    <th className="py-2.5 px-4 text-left">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data.latestBookings || []).map((b) => (
                    <tr key={b.id} className="hover:bg-[#e6eee9]/30">
                      <td className="py-2.5 px-4 font-semibold text-[#18352f]">{b.tenant_name || '-'}</td>
                      <td className="py-2.5 px-4 text-[#60736d]">
                        <span>{b.kos_name}</span>
                        {b.room_number && <span className="text-slate-400 ml-1">#{b.room_number}</span>}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="px-1.5 py-0.5 rounded-full font-bold text-[10px]" style={{ backgroundColor: `${STATUS_COLORS[b.status]}20`, color: STATUS_COLORS[b.status] }}>
                          {BOOKING_LABELS[b.status] || b.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-500 text-[10px] whitespace-nowrap">
                        {b.created_at ? new Date(b.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}
                      </td>
                    </tr>
                  ))}
                  {(!data.latestBookings || data.latestBookings.length === 0) && (
                    <tr><td colSpan={4} className="py-8 text-center text-[#91a69d] text-xs">Belum ada pesanan</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Latest Invoices */}
          <div className="jk-chart-card overflow-hidden p-0">
            <div className="px-5 py-4 border-b border-[#dce7e1] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#18352f]">Tagihan Terbaru</h3>
              <Link to="/dashboard?tab=invoices" className="text-xs font-semibold text-[#1f6b58] hover:underline">Lihat Semua →</Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="jk-table-header">
                    <th className="py-2.5 px-4 text-left">Penyewa</th>
                    <th className="py-2.5 px-4 text-left">Jumlah</th>
                    <th className="py-2.5 px-4 text-left">Status</th>
                    <th className="py-2.5 px-4 text-left">Jatuh Tempo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data.latestInvoices || []).map((inv) => (
                    <tr key={inv.id} className="hover:bg-[#e6eee9]/30">
                      <td className="py-2.5 px-4">
                        <p className="font-semibold text-slate-900">{inv.tenant_name || '-'}</p>
                        <p className="text-[10px] text-slate-400">{inv.kos_name}{inv.room_number ? ` #${inv.room_number}` : ''}</p>
                      </td>
                      <td className="py-2.5 px-4 font-bold text-slate-900">{formatCurrency(inv.amount)}</td>
                      <td className="py-2.5 px-4">
                        <span className="px-1.5 py-0.5 rounded-full font-bold text-[10px]" style={{ backgroundColor: `${INVOICE_COLORS[inv.status]}20`, color: INVOICE_COLORS[inv.status] }}>
                          {INVOICE_LABELS[inv.status] || inv.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-500 text-[10px] whitespace-nowrap">
                        {inv.due_date ? new Date(inv.due_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}
                      </td>
                    </tr>
                  ))}
                  {(!data.latestInvoices || data.latestInvoices.length === 0) && (
                    <tr><td colSpan={4} className="py-8 text-center text-[#91a69d] text-xs">Belum ada tagihan</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
