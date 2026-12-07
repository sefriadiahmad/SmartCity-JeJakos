import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  FiArrowDownLeft,
  FiArrowUpRight,
  FiCheck,
  FiCheckCircle,
  FiChevronRight,
  FiClock,
  FiEye,
  FiHome,
  FiShield,
  FiStar,
  FiUsers,
} from 'react-icons/fi';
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
} from 'recharts';
import useAuth from '../../hooks/useAuth';
import api from '../../services/api';

const ROLE_COLORS = ['#465E37', '#7E4F29', '#5E7A4B', '#9E6B3E', '#354929'];
const TYPE_COLORS = { putra: '#465E37', putri: '#7E4F29', campur: '#2E2218' };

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
  const [y, m] = ym.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${months[Number(m) - 1]} ${y.slice(2)}`;
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let active = true;
    api
      .get('/admin/dashboard')
      .then((res) => {
        if (!active) return;
        setData(res.data);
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

  if (loading) {
    return (
      <div
        role="status"
        aria-label="Memuat ringkasan admin"
        className="flex-1 bg-[var(--jk-cream-50)] py-8"
      >
        <span className="sr-only">Memuat ringkasan admin...</span>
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
      <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-[var(--jk-cream-50)] px-4 py-20 text-center text-sm text-[var(--jk-muted)]">
        <p>{loadError ? 'Gagal memuat data ringkasan admin.' : 'Data ringkasan belum tersedia.'}</p>
        {loadError && (
          <button type="button" onClick={handleRetry} className="jk-btn-primary text-sm">
            Coba Lagi
          </button>
        )}
      </div>
    );
  }

  const pendingTotal = Number(data.pendingOwners || 0) + Number(data.pendingKos || 0);

  const statCards = [
    { label: 'Total Pengguna', value: data.totalUsers, sub: 'Pemilik, pencari, admin', to: '/admin/users', warn: false },
    { label: 'Pemilik Baru', value: data.pendingOwners, sub: data.pendingOwners > 0 ? 'Perlu verifikasi' : 'Semua terverifikasi', to: '/admin/users', warn: data.pendingOwners > 0 },
    { label: 'Total Kos', value: data.totalKos, sub: 'Semua properti kos', to: '/admin/kos', warn: false },
    { label: 'Kos Baru', value: data.pendingKos, sub: data.pendingKos > 0 ? 'Perlu verifikasi' : 'Semua disetujui', to: '/admin/kos', warn: data.pendingKos > 0 },
    { label: 'Total Kamar', value: data.totalRooms, sub: `${data.availableRooms || 0} tersedia`, to: '/admin/rooms', warn: false },
    { label: 'Ulasan', value: data.totalReviews, sub: 'Moderasi konten', to: '/admin/reviews', warn: false },
  ];

  const monthSet = new Set();
  (data.monthlyUsers || []).forEach((r) => monthSet.add(r.month));
  (data.monthlyKos || []).forEach((r) => monthSet.add(r.month));
  const trendData = [...monthSet].sort().map((m) => ({
    month: formatMonth(m),
    pengguna: (data.monthlyUsers || []).find((r) => r.month === m)?.count || 0,
    kos: (data.monthlyKos || []).find((r) => r.month === m)?.count || 0,
  }));

  const kosByType = (data.kosByType || []).map((r) => ({ name: r.type, value: Number(r.count) }));
  const usersByRole = (data.usersByRole || []).map((r) => ({ name: r.role, value: Number(r.count) }));
  const kosByDistrict = (data.kosByDistrict || []).map((r) => ({ name: r.district, value: Number(r.count) }));
  const ratingDist = (data.ratingDist || []).map((r) => ({ name: `${r.rating} Bintang`, value: Number(r.count) }));

  const roomsPie = [
    { name: 'Tersedia', value: data.availableRooms || 0, fill: '#465E37' },
    { name: 'Terisi', value: data.occupiedRooms || 0, fill: '#DDD0B8' },
  ];

  const roleLabels = { admin: 'Admin', pemilik: 'Pemilik', pencari: 'Pencari' };

  return (
    <div className="flex-1 bg-[var(--jk-cream-50)] py-7 sm:py-8">
      <div className="mx-auto max-w-7xl space-y-7 px-4 sm:px-6 lg:px-8">
        {/* Welcome Header */}
        <header className="space-y-1.5">
          <p className="jk-label text-[var(--jk-sage-700)]">Pusat kendali platform</p>
          <h1 className="jk-display text-[clamp(1.7rem,2.4vw+0.8rem,2.4rem)] font-semibold leading-tight text-[var(--jk-ink)]">
            Selamat Datang Kembali, {user?.name || 'Admin'}
          </h1>
          <p className="text-sm text-[var(--jk-muted)]">
            Kelola antrean verifikasi pemilik kos, persetujuan properti baru, kamar, dan moderasi ulasan di JeJakos Jambi.
          </p>
        </header>

        {/* Primary Decision Block: Moderation Queue */}
        <section
          aria-label="Antrean moderasi hari ini"
          className="rounded-[18px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-5 sm:p-6"
        >
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="space-y-1.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                  pendingTotal > 0
                    ? 'bg-[var(--jk-warn-bg)] text-[var(--jk-warn-text)]'
                    : 'bg-[var(--jk-success-bg)] text-[var(--jk-success-text)]'
                }`}
              >
                {pendingTotal > 0 ? (
                  <>
                    <FiShield className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Antrean moderasi aktif</span>
                  </>
                ) : (
                  <>
                    <FiCheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Seluruh antrean sudah terverifikasi</span>
                  </>
                )}
              </span>

              <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)] sm:text-2xl">
                {pendingTotal > 0 ? (
                  <>
                    <span className="jk-tabular text-[var(--jk-wood-500)]">
                      {data.pendingOwners}
                    </span>{' '}
                    pemilik kos dan{' '}
                    <span className="jk-tabular text-[var(--jk-wood-500)]">{data.pendingKos}</span>{' '}
                    properti baru menunggu verifikasi
                  </>
                ) : (
                  'Semua akun pemilik dan listing kos dalam kondisi terverifikasi'
                )}
              </h2>
              <p className="text-sm text-[var(--jk-ink-body)]">
                Verifikasi properti dan pemilik membantu menjaga kualitas informasi kos bagi pencari hunian di Provinsi Jambi.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link to="/admin/users" className="jk-btn-primary text-sm">
                <FiUsers className="h-4 w-4" aria-hidden="true" />
                <span>Verifikasi Pemilik ({data.pendingOwners})</span>
              </Link>
              <Link to="/admin/kos" className="jk-btn-outline bg-[var(--jk-cream-50)] text-sm">
                <FiHome className="h-4 w-4 text-[var(--jk-sage-700)]" aria-hidden="true" />
                <span>Verifikasi Kos ({data.pendingKos})</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Platform KPI Strip */}
        <section
          aria-label="Ringkasan statistik platform"
          className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6"
        >
          {statCards.map((c) => (
            <Link
              key={c.label}
              to={c.to}
              className={`jk-card jk-card-interactive p-4 ${
                c.warn ? 'border-[var(--jk-warn-fill)]/45 bg-[var(--jk-warn-bg)]' : ''
              }`}
            >
              <p
                className={`text-[11px] font-bold uppercase tracking-wider ${
                  c.warn ? 'text-[var(--jk-warn-text)]' : 'text-[var(--jk-muted)]'
                }`}
              >
                {c.label}
              </p>
              <p
                className={`jk-tabular mt-1.5 text-2xl font-extrabold ${
                  c.warn ? 'text-[var(--jk-warn-text)]' : 'text-[var(--jk-ink)]'
                }`}
              >
                {c.value}
              </p>
              <p className="mt-0.5 text-xs text-[var(--jk-muted)]">{c.sub}</p>
            </Link>
          ))}
        </section>

        {/* Complaint Monitoring Summary Strip (Read-Only) */}
        <section
          aria-label="Ringkasan pemantauan pengaduan"
          className="jk-card p-5"
        >
          <div className="flex flex-col justify-between gap-3 border-b border-[var(--jk-cream-300)] pb-4 sm:flex-row sm:items-center">
            <div>
              <p className="jk-label inline-flex items-center gap-1.5 text-[var(--jk-sage-700)]">
                <FiEye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pemantauan & penanganan pengaduan</span>
              </p>
              <h2 className="jk-display mt-1 text-lg font-semibold text-[var(--jk-ink)]">
                Arus Pengaduan Masuk & Keluar
              </h2>
            </div>
            <Link
              to="/admin/complaints"
              className="inline-flex min-h-10 items-center gap-1 self-start text-xs font-bold text-[var(--jk-sage-700)] underline-offset-4 hover:text-[var(--jk-ink)] hover:underline sm:self-auto"
            >
              <span>Kelola & Pantau</span>
              <FiChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-[12px] border border-[var(--jk-warn-fill)]/30 bg-[var(--jk-warn-bg)] p-3.5">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--jk-warn-text)]">
                <span>Masuk</span>
                <FiArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <p className="jk-tabular mt-1 text-xl font-extrabold text-[var(--jk-ink)]">
                {data.complaintSummary?.incoming ?? 0}
              </p>
              <p className="jk-tabular mt-0.5 text-[11px] text-[var(--jk-muted)]">
                {data.complaintSummary?.open ?? 0} baru, {data.complaintSummary?.in_progress ?? 0} ditangani
              </p>
            </div>
            <div className="rounded-[12px] border border-[var(--jk-success-text)]/20 bg-[var(--jk-success-bg)] p-3.5">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--jk-success-text)]">
                <span>Keluar / Selesai</span>
                <FiArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <p className="jk-tabular mt-1 text-xl font-extrabold text-[var(--jk-ink)]">
                {data.complaintSummary?.outgoing ?? 0}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--jk-muted)]">Tiket sudah selesai</p>
            </div>
            <div className="rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-3.5">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--jk-wood-600)]">
                <span>Ke Admin</span>
                <FiShield className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <p className="jk-tabular mt-1 text-xl font-extrabold text-[var(--jk-ink)]">
                {data.complaintSummary?.toAdmin ?? 0}
              </p>
              <p className="jk-tabular mt-0.5 text-[11px] text-[var(--jk-muted)]">
                {data.complaintSummary?.toAdminIncoming ?? 0} masuk, {data.complaintSummary?.toAdminOutgoing ?? 0} selesai
              </p>
            </div>
            <div className="rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-3.5">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--jk-sage-700)]">
                <span>Ke Pemilik Kos</span>
                <FiHome className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <p className="jk-tabular mt-1 text-xl font-extrabold text-[var(--jk-ink)]">
                {data.complaintSummary?.toOwner ?? 0}
              </p>
              <p className="jk-tabular mt-0.5 text-[11px] text-[var(--jk-muted)]">
                {data.complaintSummary?.toOwnerIncoming ?? 0} masuk, {data.complaintSummary?.toOwnerOutgoing ?? 0} selesai
              </p>
            </div>
          </div>
        </section>

        {/* Charts Row 1 */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="jk-chart-card lg:col-span-2">
            <h2 className="jk-display mb-4 text-lg font-semibold text-[var(--jk-ink)]">
              Tren pertumbuhan pengguna dan kos (6 bulan)
            </h2>
            {trendData.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DDD0B8" />
                  <XAxis dataKey="month" tick={AXIS_TICK} />
                  <YAxis allowDecimals={false} tick={AXIS_TICK} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="pengguna"
                    name="Pengguna Baru"
                    stroke="var(--jk-chart-1)"
                    strokeWidth={2}
                    dot={{ r: 4, fill: '#465E37' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="kos"
                    name="Kos Baru"
                    stroke="var(--jk-chart-2)"
                    strokeWidth={2}
                    dot={{ r: 4, fill: '#7E4F29' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[240px] items-center justify-center rounded-[12px] border border-dashed border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-xs font-medium text-[var(--jk-muted)]">
                Belum ada data tren pendaftaran
              </div>
            )}
          </div>

          <div className="jk-chart-card">
            <h2 className="jk-display mb-4 text-lg font-semibold text-[var(--jk-ink)]">
              Sebaran tipe kos
            </h2>
            {kosByType.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={kosByType}
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={78}
                    paddingAngle={3}
                    dataKey="value"
                    label={({ name, value }) => `${name} (${value})`}
                    labelLine={false}
                  >
                    {kosByType.map((entry) => (
                      <Cell key={entry.name} fill={TYPE_COLORS[entry.name] || '#8A7960'} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[240px] items-center justify-center rounded-[12px] border border-dashed border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-xs font-medium text-[var(--jk-muted)]">
                Belum ada data kos
              </div>
            )}
          </div>
        </div>

        {/* Charts Row 2 */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="jk-chart-card">
            <h2 className="jk-display mb-4 text-lg font-semibold text-[var(--jk-ink)]">
              Pengguna per peran
            </h2>
            {usersByRole.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={usersByRole}
                    cx="50%"
                    cy="50%"
                    outerRadius={70}
                    dataKey="value"
                    label={({ name, value }) => `${roleLabels[name] || name} (${value})`}
                    labelLine={false}
                  >
                    {usersByRole.map((item, i) => (
                      <Cell key={item.name} fill={ROLE_COLORS[i % ROLE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[200px] items-center justify-center rounded-[12px] border border-dashed border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-xs font-medium text-[var(--jk-muted)]">
                Belum ada data pengguna
              </div>
            )}
          </div>

          <div className="jk-chart-card">
            <h2 className="jk-display mb-4 text-lg font-semibold text-[var(--jk-ink)]">
              Ketersediaan kamar
            </h2>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={roomsPie}
                  cx="50%"
                  cy="50%"
                  innerRadius={44}
                  outerRadius={70}
                  dataKey="value"
                  label={({ name, value }) => `${name} (${value})`}
                  labelLine={false}
                >
                  {roomsPie.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="jk-chart-card">
            <h2 className="jk-display mb-4 text-lg font-semibold text-[var(--jk-ink)]">
              Distribusi rating ulasan
            </h2>
            {ratingDist.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={ratingDist}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DDD0B8" />
                  <XAxis dataKey="name" tick={AXIS_TICK} />
                  <YAxis allowDecimals={false} tick={AXIS_TICK} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Bar dataKey="value" name="Jumlah" fill="var(--jk-chart-2)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[200px] items-center justify-center rounded-[12px] border border-dashed border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-xs font-medium text-[var(--jk-muted)]">
                Belum ada ulasan tercatat
              </div>
            )}
          </div>
        </div>

        {/* Kos by District */}
        {kosByDistrict.length > 0 && (
          <div className="jk-chart-card">
            <h2 className="jk-display mb-4 text-lg font-semibold text-[var(--jk-ink)]">
              Sebaran kos berdasarkan kecamatan (Top 10)
            </h2>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={kosByDistrict} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#DDD0B8" />
                <XAxis type="number" allowDecimals={false} tick={AXIS_TICK} />
                <YAxis type="category" dataKey="name" tick={AXIS_TICK} width={130} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="value" name="Jumlah Kos" fill="var(--jk-chart-1)" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Preview Tables */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Latest Users */}
          <div className="jk-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--jk-cream-300)] px-5 py-4">
              <h2 className="jk-display text-lg font-semibold text-[var(--jk-ink)]">
                Pengguna terbaru
              </h2>
              <Link
                to="/admin/users"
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
                    <th className="px-4 py-3 text-left">Nama</th>
                    <th className="px-4 py-3 text-left">Peran</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Terdaftar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--jk-cream-300)]">
                  {(data.latestUsers || []).map((u) => (
                    <tr key={u.id} className="hover:bg-[var(--jk-sage-50)]">
                      <td className="px-4 py-3">
                        <p className="font-bold text-[var(--jk-ink)]">{u.name || 'Tanpa Nama'}</p>
                        <p className="text-[11px] text-[var(--jk-muted)]">{u.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        {u.role === 'pemilik' && !u.is_approved ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-block rounded-full bg-[var(--jk-cream-100)] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[var(--jk-ink-body)]">
                              pencari
                            </span>
                            <span className="text-[10px] font-semibold text-[var(--jk-wood-500)]">
                              Calon Pemilik
                            </span>
                          </div>
                        ) : (
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                              u.role === 'admin'
                                ? 'bg-[var(--jk-cream-200)] text-[var(--jk-wood-600)]'
                                : u.role === 'pemilik'
                                  ? 'bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]'
                                  : 'bg-[var(--jk-cream-100)] text-[var(--jk-ink-body)]'
                            }`}
                          >
                            {u.role}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {u.role === 'pemilik' ? (
                          u.is_approved ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--jk-success-text)]">
                              <FiCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Disetujui</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--jk-warn-text)]">
                              <FiClock className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Menunggu</span>
                            </span>
                          )
                        ) : (
                          <span className="text-xs text-[var(--jk-muted)]">-</span>
                        )}
                      </td>
                      <td className="jk-tabular whitespace-nowrap px-4 py-3 text-[var(--jk-muted)]">
                        {u.created_at
                          ? new Date(u.created_at).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Latest Kos */}
          <div className="jk-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--jk-cream-300)] px-5 py-4">
              <h2 className="jk-display text-lg font-semibold text-[var(--jk-ink)]">
                Kos terbaru
              </h2>
              <Link
                to="/admin/kos"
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
                    <th className="px-4 py-3 text-left">Nama Kos</th>
                    <th className="px-4 py-3 text-left">Tipe</th>
                    <th className="px-4 py-3 text-left">Kecamatan</th>
                    <th className="px-4 py-3 text-left">Verifikasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--jk-cream-300)]">
                  {(data.latestKos || []).map((k) => (
                    <tr key={k.id} className="hover:bg-[var(--jk-sage-50)]">
                      <td className="px-4 py-3">
                        <Link
                          to={`/kos/${k.id}`}
                          target="_blank"
                          className="font-bold text-[var(--jk-ink)] underline-offset-4 hover:text-[var(--jk-wood-500)] hover:underline"
                        >
                          {k.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                            k.type === 'putra'
                              ? 'bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]'
                              : k.type === 'putri'
                                ? 'bg-[var(--jk-cream-200)] text-[var(--jk-wood-600)]'
                                : 'bg-[var(--jk-cream-100)] text-[var(--jk-ink)]'
                          }`}
                        >
                          {k.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[var(--jk-muted)]">{k.district || '-'}</td>
                      <td className="px-4 py-3">
                        {k.is_approved ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--jk-success-text)]">
                            <FiCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Terverifikasi</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--jk-warn-text)]">
                            <FiClock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Menunggu</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Latest Reviews */}
        <div className="jk-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--jk-cream-300)] px-5 py-4">
            <h2 className="jk-display text-lg font-semibold text-[var(--jk-ink)]">
              Ulasan terbaru
            </h2>
            <Link
              to="/admin/reviews"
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
                  <th className="px-4 py-3 text-left">Kos</th>
                  <th className="px-4 py-3 text-left">Rating</th>
                  <th className="px-4 py-3 text-left">Ulasan</th>
                  <th className="px-4 py-3 text-left">Tanggal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--jk-cream-300)]">
                {(data.latestReviews || []).map((rv) => (
                  <tr key={rv.id} className="hover:bg-[var(--jk-sage-50)]">
                    <td className="px-4 py-3 font-bold text-[var(--jk-ink)]">{rv.user_name}</td>
                    <td className="px-4 py-3 font-semibold text-[var(--jk-sage-700)]">
                      {rv.kos_name}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className="inline-flex items-center gap-0.5"
                        aria-label={`${rv.rating} dari 5 bintang`}
                      >
                        {[1, 2, 3, 4, 5].map((s) => (
                          <FiStar
                            key={s}
                            className={`h-3.5 w-3.5 ${
                              s <= rv.rating
                                ? 'fill-[var(--jk-warn-fill)] text-[var(--jk-warn-fill)]'
                                : 'text-[var(--jk-cream-300)]'
                            }`}
                            aria-hidden="true"
                          />
                        ))}
                      </span>
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-[var(--jk-ink-body)]">
                      {rv.content || <span className="text-[var(--jk-muted)]">-</span>}
                    </td>
                    <td className="jk-tabular whitespace-nowrap px-4 py-3 text-[var(--jk-muted)]">
                      {rv.created_at
                        ? new Date(rv.created_at).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
