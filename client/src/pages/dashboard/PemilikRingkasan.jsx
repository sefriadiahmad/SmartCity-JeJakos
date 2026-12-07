import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiAlertTriangle, FiCheckCircle, FiChevronRight, FiClipboard, FiFileText } from 'react-icons/fi';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
  AreaChart,
  Area,
} from 'recharts';
import useAuth from '../../hooks/useAuth';
import api from '../../services/api';
import { formatCurrency } from '../../utils/formatCurrency';

const STATUS_META = {
  pending: { label: 'Menunggu', color: '#8C5319', bg: 'var(--jk-warn-bg)', text: 'var(--jk-warn-text)' },
  accepted: { label: 'Diterima', color: '#2B5B7A', bg: 'var(--jk-info-bg)', text: 'var(--jk-info-text)' },
  active: { label: 'Aktif', color: '#465E37', bg: 'var(--jk-success-bg)', text: 'var(--jk-success-text)' },
  completed: { label: 'Selesai', color: '#5E7A4B', bg: 'var(--jk-sage-100)', text: 'var(--jk-sage-700)' },
  rejected: { label: 'Ditolak', color: '#A63A32', bg: 'var(--jk-danger-bg)', text: 'var(--jk-danger-text)' },
  cancelled: { label: 'Dibatalkan', color: '#8A7960', bg: 'var(--jk-cream-200)', text: 'var(--jk-muted)' },
};

const INVOICE_META = {
  unpaid: { label: 'Belum Bayar', color: '#8C5319', bg: 'var(--jk-warn-bg)', text: 'var(--jk-warn-text)' },
  paid: { label: 'Lunas', color: '#465E37', bg: 'var(--jk-success-bg)', text: 'var(--jk-success-text)' },
  overdue: { label: 'Tertunggak', color: '#A63A32', bg: 'var(--jk-danger-bg)', text: 'var(--jk-danger-text)' },
};

const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#FBF7F0',
  border: '1px solid #8A7960',
  borderRadius: '10px',
  color: '#2E2218',
  fontSize: '12px',
};

const AXIS_TICK = {
  fill: '#4F5E46',
  fontSize: 11,
  fontFamily: 'Plus Jakarta Sans, sans-serif',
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
  const [loading, setLoading] = useState(true);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let active = true;
    api
      .get('/kos/owner-dashboard')
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch(() => {
        if (active) setData(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retryTick]);

  const handleRetry = () => {
    setLoading(true);
    setRetryTick((t) => t + 1);
  };

  if (loading) {
    return (
      <div
        role="status"
        aria-label="Memuat ringkasan pemilik"
        className="flex-1 bg-[var(--jk-cream-50)] py-8"
      >
        <span className="sr-only">Memuat ringkasan pemilik...</span>
        <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8" aria-hidden="true">
          <div className="h-10 w-72 animate-pulse rounded-[10px] bg-[var(--jk-cream-200)]" />
          <div className="h-28 animate-pulse rounded-[18px] bg-[var(--jk-sage-100)]" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-[14px] bg-[var(--jk-cream-200)]" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-[var(--jk-cream-50)] px-4 py-20 text-center">
        <p className="text-sm font-medium text-[var(--jk-muted)]">
          Gagal memuat data ringkasan pemilik kos.
        </p>
        <button type="button" onClick={handleRetry} className="jk-btn-primary text-sm">
          Coba Lagi
        </button>
      </div>
    );
  }

  const pendingBookings =
    (data.bookingsByStatus || []).find((b) => b.status === 'pending')?.count || 0;
  const activeBookings =
    (data.bookingsByStatus || []).find((b) => b.status === 'active')?.count || 0;
  const totalBookings = (data.bookingsByStatus || []).reduce((s, b) => s + Number(b.count), 0);

  const overdueInvoices = (data.invoicesByStatus || []).find((i) => i.status === 'overdue');
  const unpaidInvoices = (data.invoicesByStatus || []).find((i) => i.status === 'unpaid');
  const overdueAmount = Number(overdueInvoices?.total_amount || 0);
  const overdueCount = Number(overdueInvoices?.count || 0);
  const unpaidAmount = Number(unpaidInvoices?.total_amount || 0);

  const occupancyRate =
    data.totalRooms > 0 ? Math.round((data.occupiedRooms / data.totalRooms) * 100) : 0;

  const bookingsByStatus = (data.bookingsByStatus || []).map((b) => ({
    name: STATUS_META[b.status]?.label || b.status,
    value: Number(b.count),
    fill: STATUS_META[b.status]?.color || '#8A7960',
  }));

  const invoicesByStatus = (data.invoicesByStatus || []).map((i) => ({
    name: INVOICE_META[i.status]?.label || i.status,
    value: Number(i.count),
    fill: INVOICE_META[i.status]?.color || '#8A7960',
  }));

  const monthlyRevenue = (data.monthlyRevenue || []).map((r) => ({
    month: formatMonth(r.month),
    pendapatan: Number(r.revenue),
  }));

  const monthSet = new Set();
  (data.monthlyBookings || []).forEach((r) => monthSet.add(r.month));
  (data.monthlyRevenue || []).forEach((r) => monthSet.add(r.month));
  const trendData = [...monthSet].sort().map((m) => ({
    month: formatMonth(m),
    pesanan: (data.monthlyBookings || []).find((r) => r.month === m)?.count || 0,
    pendapatan: Number((data.monthlyRevenue || []).find((r) => r.month === m)?.revenue || 0),
  }));

  const roomsPie = [
    { name: 'Terisi', value: data.occupiedRooms || 0, fill: '#465E37' },
    { name: 'Tersedia', value: data.availableRooms || 0, fill: '#DDD0B8' },
  ];

  const kosOccupancy = (data.kosOccupancy || []).map((k) => ({
    name: k.name.length > 18 ? `${k.name.slice(0, 18)}...` : k.name,
    terisi: Number(k.total_rooms) - Number(k.available_rooms),
    tersedia: Number(k.available_rooms),
  }));

  const needsAction = pendingBookings > 0 || overdueCount > 0;

  return (
    <div className="flex-1 bg-[var(--jk-cream-50)] py-7 sm:py-8">
      <div className="mx-auto max-w-7xl space-y-7 px-4 sm:px-6 lg:px-8">
        {/* Welcome Header */}
        <header className="space-y-1.5">
          <p className="jk-label text-[var(--jk-sage-700)]">Ringkasan pemilik</p>
          <h1 className="jk-display text-[clamp(1.7rem,2.4vw+0.8rem,2.4rem)] font-semibold leading-tight text-[var(--jk-ink)]">
            Selamat Datang Kembali, {user?.name || 'Pemilik'}
          </h1>
          <p className="text-sm text-[var(--jk-muted)]">
            Pantau antrean pesanan masuk, tingkat okupansi kamar, dan pendapatan kos Anda di Provinsi Jambi.
          </p>
        </header>

        {/* Unapproved Account Notice */}
        {user?.role === 'pemilik' && !user?.is_approved && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-[16px] border border-[var(--jk-warn-fill)]/35 bg-[var(--jk-warn-bg)] p-4 text-[var(--jk-warn-text)]"
          >
            <FiAlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="text-xs leading-relaxed">
              <p className="text-sm font-bold">Akun Sedang Dalam Verifikasi Admin</p>
              <p className="mt-0.5">
                Anda sudah dapat melengkapi data properti kos, dan listing akan tampil publik setelah verifikasi admin selesai.
              </p>
            </div>
          </div>
        )}

        {/* Primary Decision Queue Banner */}
        <section
          aria-label="Antrean prioritas pemilik"
          className="rounded-[18px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-5 sm:p-6"
        >
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="space-y-1.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                  needsAction
                    ? 'bg-[var(--jk-warn-bg)] text-[var(--jk-warn-text)]'
                    : 'bg-[var(--jk-success-bg)] text-[var(--jk-success-text)]'
                }`}
              >
                {needsAction ? (
                  <>
                    <FiAlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Perlu tindak lanjut hari ini</span>
                  </>
                ) : (
                  <>
                    <FiCheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Operasional terkendali</span>
                  </>
                )}
              </span>

              <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)] sm:text-2xl">
                {needsAction ? (
                  <>
                    <span className="jk-tabular text-[var(--jk-wood-500)]">{pendingBookings}</span>{' '}
                    pesanan menunggu konfirmasi dan{' '}
                    <span className="jk-tabular text-[var(--jk-danger-text)]">{overdueCount}</span>{' '}
                    tagihan tertunggak
                  </>
                ) : (
                  <>
                    Okupansi saat ini{' '}
                    <span className="jk-tabular text-[var(--jk-sage-700)]">{occupancyRate}%</span>{' '}
                    dari {data.totalRooms} kamar terdaftar
                  </>
                )}
              </h2>
              <p className="text-sm text-[var(--jk-ink-body)]">
                {needsAction
                  ? 'Tanggapi pesanan lebih cepat untuk menjaga kepercayaan calon penghuni dan keakuratan status kamar.'
                  : 'Semua pesanan masuk telah diproses dan tidak ada tagihan yang melewati batas jatuh tempo.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link to="/dashboard?tab=bookings" className="jk-btn-primary text-sm">
                <FiClipboard className="h-4 w-4" aria-hidden="true" />
                <span>Pesanan Masuk ({pendingBookings})</span>
              </Link>
              <Link
                to="/dashboard?tab=invoices"
                className="jk-btn-outline bg-[var(--jk-cream-50)] text-sm"
              >
                <FiFileText className="h-4 w-4 text-[var(--jk-sage-700)]" aria-hidden="true" />
                <span>Tagihan Penghuni</span>
              </Link>
            </div>
          </div>
        </section>

        {/* 6 Tabular KPI Cards */}
        <section
          aria-label="Statistik usaha kos"
          className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6"
        >
          <Link to="/dashboard" className="jk-card jk-card-interactive min-w-0 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
              Total Kos
            </p>
            <p className="jk-tabular mt-1.5 text-xl font-extrabold text-[var(--jk-ink)]">
              {data.totalKos}
            </p>
            <p className="mt-0.5 text-xs text-[var(--jk-muted)]">Properti terdaftar</p>
          </Link>

          <Link to="/dashboard" className="jk-card jk-card-interactive p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
              Total Kamar
            </p>
            <p className="jk-tabular mt-1.5 text-xl font-extrabold text-[var(--jk-ink)]">
              {data.totalRooms}
            </p>
            <p className="jk-tabular mt-0.5 text-xs font-semibold text-[var(--jk-sage-700)]">
              Okupansi {occupancyRate}%
            </p>
          </Link>

          <Link
            to="/dashboard?tab=bookings"
            className={`jk-card jk-card-interactive p-4 ${
              pendingBookings > 0
                ? 'border-[var(--jk-warn-fill)]/45 bg-[var(--jk-warn-bg)]'
                : ''
            }`}
          >
            <p
              className={`text-[11px] font-bold uppercase tracking-wider ${
                pendingBookings > 0 ? 'text-[var(--jk-warn-text)]' : 'text-[var(--jk-muted)]'
              }`}
            >
              Pesanan Pending
            </p>
            <p
              className={`jk-tabular mt-1.5 text-xl font-extrabold ${
                pendingBookings > 0 ? 'text-[var(--jk-warn-text)]' : 'text-[var(--jk-ink)]'
              }`}
            >
              {pendingBookings}
            </p>
            <p className="mt-0.5 text-xs text-[var(--jk-muted)]">
              {pendingBookings > 0 ? 'Perlu ditanggapi' : 'Semua ditanggapi'}
            </p>
          </Link>

          <Link to="/dashboard?tab=bookings" className="jk-card jk-card-interactive p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
              Penyewa Aktif
            </p>
            <p className="jk-tabular mt-1.5 text-xl font-extrabold text-[var(--jk-sage-700)]">
              {activeBookings}
            </p>
            <p className="mt-0.5 text-xs text-[var(--jk-muted)]">Sedang menghuni</p>
          </Link>

          <div className="min-w-0 rounded-[14px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-sage-700)]">
              Total Pendapatan
            </p>
            <p className="jk-tabular mt-1.5 break-words text-base font-extrabold leading-snug text-[var(--jk-wood-500)] sm:text-lg xl:text-[17px] 2xl:text-xl">
              {formatCurrency(data.totalRevenue)}
            </p>
            <p className="mt-0.5 text-xs text-[var(--jk-sage-700)]">Sudah dibayar</p>
          </div>

          <Link
            to="/dashboard?tab=invoices"
            className={`jk-card jk-card-interactive min-w-0 p-4 ${
              overdueAmount > 0
                ? 'border-[var(--jk-danger-fill)]/40 bg-[var(--jk-danger-bg)]'
                : ''
            }`}
          >
            <p
              className={`text-[11px] font-bold uppercase tracking-wider ${
                overdueAmount > 0 ? 'text-[var(--jk-danger-text)]' : 'text-[var(--jk-muted)]'
              }`}
            >
              Tertunggak
            </p>
            <p
              className={`jk-tabular mt-1.5 break-words text-base font-extrabold leading-snug sm:text-lg xl:text-[17px] 2xl:text-xl ${
                overdueAmount > 0 ? 'text-[var(--jk-danger-text)]' : 'text-[var(--jk-ink)]'
              }`}
            >
              {formatCurrency(overdueAmount)}
            </p>
            <p className="mt-0.5 text-xs text-[var(--jk-muted)]">
              {overdueAmount > 0 ? 'Perlu tindak lanjut' : 'Tidak ada tunggakan'}
            </p>
          </Link>
        </section>

        {/* Charts Row 1 */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="jk-chart-card lg:col-span-2">
            <h2 className="jk-display mb-4 text-lg font-semibold text-[var(--jk-ink)]">
              Tren pendapatan 6 bulan terakhir
            </h2>
            {monthlyRevenue.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={monthlyRevenue}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DDD0B8" />
                  <XAxis dataKey="month" tick={AXIS_TICK} />
                  <YAxis
                    tick={AXIS_TICK}
                    tickFormatter={(v) =>
                      v >= 1000000
                        ? `${(v / 1000000).toFixed(1)}jt`
                        : v >= 1000
                          ? `${(v / 1000).toFixed(0)}rb`
                          : v
                    }
                  />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_STYLE}
                    formatter={(v) => formatCurrency(v)}
                  />
                  <Area
                    type="monotone"
                    dataKey="pendapatan"
                    name="Pendapatan"
                    stroke="var(--jk-chart-1)"
                    fill="var(--jk-chart-1)"
                    fillOpacity={0.16}
                    strokeWidth={2}
                    dot={{ r: 4, fill: '#465E37' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[240px] items-center justify-center rounded-[12px] border border-dashed border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-xs font-medium text-[var(--jk-muted)]">
                Belum ada data pendapatan bulanan
              </div>
            )}
          </div>

          <div className="jk-chart-card">
            <h2 className="jk-display mb-4 text-lg font-semibold text-[var(--jk-ink)]">
              Ketersediaan kamar
            </h2>
            {data.totalRooms > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={190}>
                  <PieChart>
                    <Pie
                      data={roomsPie}
                      cx="50%"
                      cy="50%"
                      innerRadius={46}
                      outerRadius={74}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {roomsPie.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs">
                  {roomsPie.map((entry) => (
                    <span key={entry.name} className="inline-flex items-center gap-1.5 text-[var(--jk-ink-body)]">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-[var(--jk-cream-border)]/40"
                        style={{ backgroundColor: entry.fill }}
                        aria-hidden="true"
                      />
                      <span>{entry.name}</span>
                      <strong className="jk-tabular font-bold text-[var(--jk-ink)]">
                        ({entry.value})
                      </strong>
                    </span>
                  ))}
                </div>
                <p className="jk-tabular mt-2 text-center text-xs text-[var(--jk-muted)]">
                  Tingkat okupansi:{' '}
                  <strong className="font-bold text-[var(--jk-ink)]">{occupancyRate}%</strong>
                </p>
              </>
            ) : (
              <div className="flex h-[210px] items-center justify-center rounded-[12px] border border-dashed border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-xs font-medium text-[var(--jk-muted)]">
                Belum ada kamar terdaftar
              </div>
            )}
          </div>
        </div>

        {/* Charts Row 2 */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="jk-chart-card">
            <h2 className="jk-display mb-4 text-lg font-semibold text-[var(--jk-ink)]">
              Tren pesanan 6 bulan
            </h2>
            {trendData.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DDD0B8" />
                  <XAxis dataKey="month" tick={AXIS_TICK} />
                  <YAxis allowDecimals={false} tick={AXIS_TICK} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Line
                    type="monotone"
                    dataKey="pesanan"
                    name="Pesanan"
                    stroke="var(--jk-chart-2)"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#7E4F29' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[200px] items-center justify-center rounded-[12px] border border-dashed border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-xs font-medium text-[var(--jk-muted)]">
                Belum ada tren pesanan
              </div>
            )}
          </div>

          <div className="jk-chart-card">
            <h2 className="jk-display mb-4 text-lg font-semibold text-[var(--jk-ink)]">
              Status pesanan
            </h2>
            {bookingsByStatus.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie
                      data={bookingsByStatus}
                      cx="50%"
                      cy="50%"
                      innerRadius={38}
                      outerRadius={68}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {bookingsByStatus.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
                  {bookingsByStatus.map((entry) => (
                    <span key={entry.name} className="inline-flex items-center gap-1.5 text-[var(--jk-ink-body)]">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: entry.fill }}
                        aria-hidden="true"
                      />
                      <span>{entry.name}</span>
                      <strong className="jk-tabular font-bold text-[var(--jk-ink)]">
                        ({entry.value})
                      </strong>
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex h-[200px] items-center justify-center rounded-[12px] border border-dashed border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-xs font-medium text-[var(--jk-muted)]">
                Belum ada pesanan
              </div>
            )}
            <p className="jk-tabular mt-1 text-center text-xs text-[var(--jk-muted)]">
              Total: <strong className="text-[var(--jk-ink)]">{totalBookings}</strong> pesanan
            </p>
          </div>

          <div className="jk-chart-card">
            <h2 className="jk-display mb-4 text-lg font-semibold text-[var(--jk-ink)]">
              Status tagihan
            </h2>
            {invoicesByStatus.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie
                      data={invoicesByStatus}
                      cx="50%"
                      cy="50%"
                      innerRadius={38}
                      outerRadius={68}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {invoicesByStatus.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
                  {invoicesByStatus.map((entry) => (
                    <span key={entry.name} className="inline-flex items-center gap-1.5 text-[var(--jk-ink-body)]">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: entry.fill }}
                        aria-hidden="true"
                      />
                      <span>{entry.name}</span>
                      <strong className="jk-tabular font-bold text-[var(--jk-ink)]">
                        ({entry.value})
                      </strong>
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex h-[200px] items-center justify-center rounded-[12px] border border-dashed border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-xs font-medium text-[var(--jk-muted)]">
                Belum ada tagihan
              </div>
            )}
            {(unpaidAmount > 0 || overdueAmount > 0) && (
              <div className="jk-tabular mt-1 flex flex-wrap justify-center gap-x-3 gap-y-0.5 text-xs text-[var(--jk-muted)]">
                {unpaidAmount > 0 && (
                  <span>
                    Belum bayar:{' '}
                    <strong className="text-[var(--jk-warn-text)]">
                      {formatCurrency(unpaidAmount)}
                    </strong>
                  </span>
                )}
                {overdueAmount > 0 && (
                  <span>
                    Tertunggak:{' '}
                    <strong className="text-[var(--jk-danger-text)]">
                      {formatCurrency(overdueAmount)}
                    </strong>
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Occupancy per Kos */}
        {kosOccupancy.length > 0 && (
          <div className="jk-chart-card">
            <h2 className="jk-display mb-4 text-lg font-semibold text-[var(--jk-ink)]">
              Okupansi per properti kos
            </h2>
            <ResponsiveContainer width="100%" height={Math.max(170, kosOccupancy.length * 44)}>
              <BarChart data={kosOccupancy} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#DDD0B8" />
                <XAxis type="number" allowDecimals={false} tick={AXIS_TICK} />
                <YAxis type="category" dataKey="name" tick={AXIS_TICK} width={140} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="terisi" name="Terisi" stackId="a" fill="#465E37" />
                <Bar
                  dataKey="tersedia"
                  name="Tersedia"
                  stackId="a"
                  fill="#DDD0B8"
                  radius={[0, 6, 6, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Latest Preview Lists */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Latest Bookings */}
          <div className="jk-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--jk-cream-300)] px-5 py-4">
              <h2 className="jk-display text-lg font-semibold text-[var(--jk-ink)]">
                Pesanan terbaru
              </h2>
              <Link
                to="/dashboard?tab=bookings"
                className="inline-flex min-h-9 items-center gap-1 text-xs font-bold text-[var(--jk-sage-700)] underline-offset-4 hover:text-[var(--jk-ink)] hover:underline"
              >
                <span>Lihat Semua</span>
                <FiChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="jk-table-header">
                    <th className="px-4 py-3 text-left">Penyewa</th>
                    <th className="px-4 py-3 text-left">Kos / Kamar</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--jk-cream-300)]">
                  {(data.latestBookings || []).map((b) => {
                    const meta = STATUS_META[b.status] || {
                      label: b.status,
                      bg: 'var(--jk-cream-200)',
                      text: 'var(--jk-ink)',
                    };
                    return (
                      <tr key={b.id} className="hover:bg-[var(--jk-sage-50)]">
                        <td className="px-4 py-3 font-bold text-[var(--jk-ink)]">
                          {b.tenant_name || '-'}
                        </td>
                        <td className="px-4 py-3 text-[var(--jk-ink-body)]">
                          <span>{b.kos_name}</span>
                          {b.room_number && (
                            <span className="ml-1 text-[var(--jk-muted)]">#{b.room_number}</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                            style={{ backgroundColor: meta.bg, color: meta.text }}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="jk-tabular whitespace-nowrap px-4 py-3 text-[var(--jk-muted)]">
                          {b.created_at
                            ? new Date(b.created_at).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '-'}
                        </td>
                      </tr>
                    );
                  })}
                  {(!data.latestBookings || data.latestBookings.length === 0) && (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-8 text-center text-xs text-[var(--jk-muted)]"
                      >
                        Belum ada pesanan masuk.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Latest Invoices */}
          <div className="jk-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--jk-cream-300)] px-5 py-4">
              <h2 className="jk-display text-lg font-semibold text-[var(--jk-ink)]">
                Tagihan terbaru
              </h2>
              <Link
                to="/dashboard?tab=invoices"
                className="inline-flex min-h-9 items-center gap-1 text-xs font-bold text-[var(--jk-sage-700)] underline-offset-4 hover:text-[var(--jk-ink)] hover:underline"
              >
                <span>Lihat Semua</span>
                <FiChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="jk-table-header">
                    <th className="px-4 py-3 text-left">Penyewa</th>
                    <th className="px-4 py-3 text-left">Jumlah</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Jatuh Tempo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--jk-cream-300)]">
                  {(data.latestInvoices || []).map((inv) => {
                    const meta = INVOICE_META[inv.status] || {
                      label: inv.status,
                      bg: 'var(--jk-cream-200)',
                      text: 'var(--jk-ink)',
                    };
                    return (
                      <tr key={inv.id} className="hover:bg-[var(--jk-sage-50)]">
                        <td className="px-4 py-3">
                          <p className="font-bold text-[var(--jk-ink)]">{inv.tenant_name || '-'}</p>
                          <p className="text-[11px] text-[var(--jk-muted)]">
                            {inv.kos_name}
                            {inv.room_number ? ` #${inv.room_number}` : ''}
                          </p>
                        </td>
                        <td className="jk-tabular whitespace-nowrap px-4 py-3 font-extrabold text-[var(--jk-wood-500)]">
                          {formatCurrency(inv.amount)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                            style={{ backgroundColor: meta.bg, color: meta.text }}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="jk-tabular whitespace-nowrap px-4 py-3 text-[var(--jk-muted)]">
                          {inv.due_date
                            ? new Date(inv.due_date).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '-'}
                        </td>
                      </tr>
                    );
                  })}
                  {(!data.latestInvoices || data.latestInvoices.length === 0) && (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-8 text-center text-xs text-[var(--jk-muted)]"
                      >
                        Belum ada tagihan tercatat.
                      </td>
                    </tr>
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
