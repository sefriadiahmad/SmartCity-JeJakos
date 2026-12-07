import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiAlertCircle,
  FiCheckCircle,
  FiChevronRight,
  FiCreditCard,
  FiHome,
  FiSearch,
} from 'react-icons/fi';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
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
  unpaid: { label: 'Belum Bayar', color: '#8C5319' },
  paid: { label: 'Lunas', color: '#465E37' },
  overdue: { label: 'Tertunggak', color: '#A63A32' },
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

function formatRoomLabel(roomNumber) {
  if (!roomNumber) return '';
  const trimmed = String(roomNumber).trim();
  return /^kamar\b/i.test(trimmed) ? trimmed : `Kamar ${trimmed}`;
}

function monthLabel(value) {
  const date = new Date(`${value}-01T00:00:00`);
  return date.toLocaleDateString('id-ID', { month: 'short' });
}

function getRecentSixMonths() {
  return [...Array(6)].map((_, index) => {
    const date = new Date();
    date.setMonth(date.getMonth() - 5 + index);
    return date.toISOString().slice(0, 7);
  });
}

export default function PencariRingkasan() {
  const { user } = useAuth();
  const [recentMonths] = useState(getRecentSixMonths);
  const [bookings, setBookings] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/bookings', { params: { limit: 50 } }),
      api.get('/invoices', { params: { limit: 50 } }),
    ])
      .then(([bookingRes, invoiceRes]) => {
        if (!active) return;
        setBookings(bookingRes.data?.bookings || bookingRes.data?.data || []);
        setInvoices(invoiceRes.data?.invoices || invoiceRes.data?.data || []);
        setLoadError(false);
      })
      .catch(() => {
        if (active) setLoadError(true);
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
    setLoadError(false);
    setRetryTick((t) => t + 1);
  };

  const stats = useMemo(
    () => ({
      total: bookings.length,
      active: bookings.filter((b) => b.status === 'active').length,
      waiting: bookings.filter((b) => b.status === 'pending' || b.status === 'accepted').length,
      unpaid: invoices.filter((i) => i.status === 'unpaid' || i.status === 'overdue').length,
    }),
    [bookings, invoices]
  );

  const activeBooking = useMemo(
    () => bookings.find((b) => b.status === 'active') || null,
    [bookings]
  );

  const urgentInvoice = useMemo(
    () =>
      invoices.find((i) => i.status === 'overdue') ||
      invoices.find((i) => i.status === 'unpaid') ||
      null,
    [invoices]
  );

  const statusData = useMemo(
    () =>
      Object.keys(STATUS_META)
        .map((status) => ({
          name: STATUS_META[status].label,
          value: bookings.filter((b) => b.status === status).length,
          fill: STATUS_META[status].color,
        }))
        .filter((item) => item.value > 0),
    [bookings]
  );

  const invoiceData = useMemo(
    () =>
      Object.keys(INVOICE_META)
        .map((status) => ({
          name: INVOICE_META[status].label,
          value: invoices.filter((i) => i.status === status).length,
          fill: INVOICE_META[status].color,
        }))
        .filter((item) => item.value > 0),
    [invoices]
  );

  const trendData = useMemo(
    () =>
      recentMonths.map((month) => ({
        month: monthLabel(month),
        pesanan: bookings.filter((b) => b.created_at?.slice(0, 7) === month).length,
      })),
    [bookings, recentMonths]
  );

  const outstanding = invoices
    .filter((i) => i.status !== 'paid')
    .reduce((sum, invoice) => sum + Number(invoice.amount || 0), 0);

  const latest = bookings.slice(0, 5);

  if (loading) {
    return (
      <div
        role="status"
        aria-label="Memuat ringkasan pencari"
        className="flex-1 bg-[var(--jk-cream-50)] py-8"
      >
        <span className="sr-only">Memuat ringkasan pencari...</span>
        <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8" aria-hidden="true">
          <div className="h-10 w-64 animate-pulse rounded-[10px] bg-[var(--jk-cream-200)]" />
          <div className="h-32 animate-pulse rounded-[18px] bg-[var(--jk-sage-100)]" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-[14px] bg-[var(--jk-cream-200)]" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-[var(--jk-cream-50)] py-7 sm:py-8">
      <div className="mx-auto max-w-7xl space-y-7 px-4 sm:px-6 lg:px-8">
        {/* Page Heading */}
        <header className="space-y-1.5">
          <p className="jk-label text-[var(--jk-sage-700)]">Ringkasan pencari</p>
          <h1 className="jk-display text-[clamp(1.7rem,2.4vw+0.8rem,2.4rem)] font-semibold leading-tight text-[var(--jk-ink)]">
            Selamat Datang, {user?.name || 'Pencari Kos'}
          </h1>
          <p className="text-sm text-[var(--jk-muted)]">
            Pantau status hunian aktif, pemesanan kamar, dan jatuh tempo tagihan Anda dari satu layar.
          </p>
        </header>

        {loadError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-4 text-sm text-[var(--jk-danger-text)]"
          >
            <span className="flex items-center gap-2 font-medium">
              <FiAlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sebagian data ringkasan gagal dimuat.</span>
            </span>
            <button
              type="button"
              onClick={handleRetry}
              className="min-h-10 rounded-[10px] border border-[var(--jk-danger-fill)]/40 bg-[var(--jk-cream-50)] px-3.5 text-xs font-bold text-[var(--jk-danger-text)]"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* Primary Decision Block: Active Stay / Due Invoice Action Panel */}
        <section
          aria-label="Prioritas tindakan saat ini"
          className="rounded-[18px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-5 sm:p-6"
        >
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="space-y-2">
              {urgentInvoice ? (
                <>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                      urgentInvoice.status === 'overdue'
                        ? 'bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)]'
                        : 'bg-[var(--jk-warn-bg)] text-[var(--jk-warn-text)]'
                    }`}
                  >
                    <FiAlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {urgentInvoice.status === 'overdue'
                        ? 'Tagihan melewati jatuh tempo'
                        : `${stats.unpaid} tagihan perlu dibayar`}
                    </span>
                  </span>
                  <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)] sm:text-2xl">
                    Total tagihan berjalan:{' '}
                    <span className="jk-tabular text-[var(--jk-wood-500)]">
                      {formatCurrency(outstanding)}
                    </span>
                  </h2>
                  <p className="text-sm text-[var(--jk-ink-body)]">
                    Selesaikan pembayaran tagihan tepat waktu agar status sewa kamar tetap tercatat aktif.
                  </p>
                </>
              ) : activeBooking ? (
                <>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--jk-success-bg)] px-3 py-1 text-xs font-bold text-[var(--jk-success-text)]">
                    <FiCheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hunian aktif berjalan lancar</span>
                  </span>
                  <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)] sm:text-2xl">
                    {activeBooking.kos?.name || activeBooking.kos_name || 'Kos Aktif Anda'}
                    {activeBooking.room?.room_number
                      ? ` (${formatRoomLabel(activeBooking.room.room_number)})`
                      : ''}
                  </h2>
                  <p className="text-sm text-[var(--jk-ink-body)]">
                    Tidak ada tagihan tertunggak saat ini. Anda dapat menghubungi pemilik atau melaporkan kendala fasilitas kapan saja.
                  </p>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--jk-cream-50)] px-3 py-1 text-xs font-bold text-[var(--jk-sage-700)]">
                    <FiHome className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Belum ada kamar aktif</span>
                  </span>
                  <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)] sm:text-2xl">
                    Temukan hunian kos yang sesuai di Jambi
                  </h2>
                  <p className="text-sm text-[var(--jk-ink-body)]">
                    Bandingkan lokasi dekat kampus, fasilitas, dan ulasan penghuni sebelum mengajukan pemesanan kamar.
                  </p>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {urgentInvoice ? (
                <>
                  <Link to="/invoices" className="jk-btn-primary text-sm">
                    <FiCreditCard className="h-4 w-4" aria-hidden="true" />
                    <span>Bayar Tagihan</span>
                  </Link>
                  <Link to="/bookings" className="jk-btn-outline bg-[var(--jk-cream-50)] text-sm">
                    Lihat Pemesanan
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/dashboard/search" className="jk-btn-primary text-sm">
                    <FiSearch className="h-4 w-4" aria-hidden="true" />
                    <span>Cari Kos</span>
                  </Link>
                  <Link to="/invoices" className="jk-btn-outline bg-[var(--jk-cream-50)] text-sm">
                    Lihat Tagihan
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Flat Tabular Metrics Strip */}
        <section aria-label="Ringkasan angka utama" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            {
              label: 'Total Pemesanan',
              value: stats.total,
              note: 'Seluruh riwayat',
              accent: 'text-[var(--jk-ink)]',
              to: '/bookings',
            },
            {
              label: 'Menunggu / Diterima',
              value: stats.waiting,
              note: 'Perlu dipantau',
              accent: stats.waiting > 0 ? 'text-[var(--jk-warn-text)]' : 'text-[var(--jk-ink)]',
              to: '/bookings',
            },
            {
              label: 'Kos Aktif',
              value: stats.active,
              note: 'Sedang dihuni',
              accent: 'text-[var(--jk-sage-700)]',
              to: '/bookings',
            },
            {
              label: 'Tagihan Berjalan',
              value: stats.unpaid,
              note: formatCurrency(outstanding),
              accent: outstanding > 0 ? 'text-[var(--jk-danger-text)]' : 'text-[var(--jk-ink)]',
              to: '/invoices',
            },
          ].map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className="jk-card jk-card-interactive p-4"
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
                {item.label}
              </p>
              <p className={`jk-tabular mt-1.5 text-2xl font-extrabold ${item.accent}`}>
                {item.value}
              </p>
              <p className="jk-tabular mt-1 text-xs font-medium text-[var(--jk-muted)]">
                {item.note}
              </p>
            </Link>
          ))}
        </section>

        {/* Charts Row 1 */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="jk-chart-card lg:col-span-2">
            <h2 className="jk-display mb-4 text-lg font-semibold text-[var(--jk-ink)]">
              Aktivitas pemesanan 6 bulan terakhir
            </h2>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DDD0B8" />
                <XAxis dataKey="month" tick={AXIS_TICK} />
                <YAxis allowDecimals={false} tick={AXIS_TICK} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Area
                  type="monotone"
                  dataKey="pesanan"
                  name="Pesanan"
                  stroke="var(--jk-chart-1)"
                  fill="var(--jk-chart-1)"
                  fillOpacity={0.16}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="jk-chart-card">
            <h2 className="jk-display mb-4 text-lg font-semibold text-[var(--jk-ink)]">
              Distribusi status pemesanan
            </h2>
            {statusData.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={190}>
                  <PieChart>
                    <Pie
                      data={statusData}
                      dataKey="value"
                      innerRadius={44}
                      outerRadius={72}
                      paddingAngle={3}
                    >
                      {statusData.map((item) => (
                        <Cell key={item.name} fill={item.fill} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
                  {statusData.map((item) => (
                    <span
                      key={item.name}
                      className="inline-flex items-center gap-1.5 text-[var(--jk-ink-body)]"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.fill }}
                        aria-hidden="true"
                      />
                      <span>{item.name}</span>
                      <strong className="jk-tabular font-bold text-[var(--jk-ink)]">
                        ({item.value})
                      </strong>
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex h-[220px] items-center justify-center rounded-[12px] border border-dashed border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-xs font-medium text-[var(--jk-muted)]">
                Belum ada data pemesanan
              </div>
            )}
          </div>
        </div>

        {/* Charts Row 2 + Latest Bookings */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="jk-chart-card">
            <h2 className="jk-display mb-4 text-lg font-semibold text-[var(--jk-ink)]">
              Ringkasan status tagihan
            </h2>
            {invoiceData.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={190}>
                  <PieChart>
                    <Pie
                      data={invoiceData}
                      dataKey="value"
                      innerRadius={44}
                      outerRadius={72}
                      paddingAngle={3}
                    >
                      {invoiceData.map((item) => (
                        <Cell key={item.name} fill={item.fill} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
                  {invoiceData.map((item) => (
                    <span
                      key={item.name}
                      className="inline-flex items-center gap-1.5 text-[var(--jk-ink-body)]"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.fill }}
                        aria-hidden="true"
                      />
                      <span>{item.name}</span>
                      <strong className="jk-tabular font-bold text-[var(--jk-ink)]">
                        ({item.value})
                      </strong>
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex h-[220px] items-center justify-center rounded-[12px] border border-dashed border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-xs font-medium text-[var(--jk-muted)]">
                Belum ada tagihan tercatat
              </div>
            )}
          </div>

          <div className="jk-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--jk-cream-300)] px-5 py-4">
              <h2 className="jk-display text-lg font-semibold text-[var(--jk-ink)]">
                Pemesanan terbaru
              </h2>
              <Link
                to="/bookings"
                className="inline-flex min-h-9 items-center gap-1 text-xs font-bold text-[var(--jk-sage-700)] underline-offset-4 hover:text-[var(--jk-ink)] hover:underline"
              >
                <span>Lihat Semua</span>
                <FiChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            <div className="divide-y divide-[var(--jk-cream-300)]">
              {latest.map((booking) => {
                const meta = STATUS_META[booking.status] || {
                  label: booking.status,
                  bg: 'var(--jk-cream-200)',
                  text: 'var(--jk-ink)',
                };
                return (
                  <Link
                    to="/bookings"
                    key={booking.id}
                    className="flex min-h-14 items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[var(--jk-sage-50)]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[var(--jk-ink)]">
                        {booking.kos?.name || booking.kos_name || 'Kos'}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--jk-muted)]">
                        {booking.room?.room_number
                          ? formatRoomLabel(booking.room.room_number)
                          : 'Detail pemesanan'}
                      </p>
                    </div>
                    <span
                      className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold"
                      style={{ backgroundColor: meta.bg, color: meta.text }}
                    >
                      {meta.label}
                    </span>
                  </Link>
                );
              })}
              {latest.length === 0 && (
                <p className="px-5 py-10 text-center text-xs font-medium text-[var(--jk-muted)]">
                  Belum ada riwayat pemesanan kamar.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
