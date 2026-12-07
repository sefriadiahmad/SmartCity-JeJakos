import { useEffect, useId, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiClock,
  FiFileText,
  FiHome,
  FiMessageSquare,
  FiShield,
} from 'react-icons/fi';
import useAuth from '../../hooks/useAuth';
import api from '../../services/api';
import { JK_MOTION } from '../../lib/gsap';
import AnimatedModal from '../../components/common/AnimatedModal';

const ADMIN_CATEGORIES = [
  'Akun & Login',
  'Pembayaran & Tagihan',
  'Laporan Listing Kos',
  'Kendala Teknis',
  'Lainnya',
];

const STATUS_META = {
  open: {
    label: 'Baru',
    badgeClass: 'border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)]',
    icon: FiAlertTriangle,
  },
  in_progress: {
    label: 'Ditangani',
    badgeClass: 'border-[var(--jk-warn-fill)]/35 bg-[var(--jk-warn-bg)] text-[var(--jk-warn-text)]',
    icon: FiClock,
  },
  resolved: {
    label: 'Selesai',
    badgeClass: 'border-[var(--jk-success-text)]/25 bg-[var(--jk-success-bg)] text-[var(--jk-success-text)]',
    icon: FiCheckCircle,
  },
};

const FILTER_TABS = [
  { id: 'all', label: 'Semua' },
  { id: 'open', label: 'Baru' },
  { id: 'in_progress', label: 'Ditangani' },
  { id: 'resolved', label: 'Selesai' },
];

const formatDateTime = (value) =>
  new Date(value).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export default function ComplaintsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const shouldReduceMotion = useReducedMotion();
  const idPrefix = useId();
  const adminFormRef = useRef(null);
  const adminSubjectInputRef = useRef(null);

  const activeChannel = searchParams.get('tujuan') === 'admin' ? 'admin' : 'owner';

  const [ownerComplaints, setOwnerComplaints] = useState([]);
  const [adminComplaints, setAdminComplaints] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [selected, setSelected] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const [ownerForm, setOwnerForm] = useState({ booking_id: '', subject: '', description: '' });
  const [adminForm, setAdminForm] = useState({
    category: ADMIN_CATEGORIES[0],
    subject: '',
    description: '',
  });
  const [responseText, setResponseText] = useState('');

  const isPencari = user?.role === 'pencari';
  const isPemilik = user?.role === 'pemilik';

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/complaints', { params: { target: 'owner', limit: 100 } }),
      api.get('/complaints', { params: { target: 'admin', limit: 100 } }),
    ])
      .then(([ownerRes, adminRes]) => {
        if (!active) return;
        setOwnerComplaints(ownerRes.data?.complaints || []);
        setAdminComplaints(adminRes.data?.complaints || []);
        setError('');
      })
      .catch((err) => {
        if (active) {
          setError(err.response?.data?.error || 'Gagal memuat tiket pengaduan');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshTick]);

  useEffect(() => {
    if (!isPencari) return;
    api
      .get('/bookings', { params: { status: 'active', limit: 100 } })
      .then((res) => setBookings(res.data?.bookings || []))
      .catch(() => {});
  }, [isPencari]);

  const switchChannel = (nextChannel, focusAdminForm = false) => {
    setStatusFilter('all');
    setError('');
    setSuccess('');
    if (nextChannel === 'admin') {
      setSearchParams({ tujuan: 'admin' }, { replace: true });
      if (focusAdminForm) {
        window.requestAnimationFrame(() => {
          adminFormRef.current?.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth', block: 'start' });
          adminSubjectInputRef.current?.focus();
        });
      }
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const triggerReload = () => {
    setRefreshTick((t) => t + 1);
  };

  const openDetail = async (id) => {
    try {
      const res = await api.get(`/complaints/${id}`);
      setSelected(res.data.complaint);
      setResponseText('');
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal memuat detail pengaduan');
    }
  };

  const handleCreateOwnerComplaint = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.post('/complaints', {
        target: 'owner',
        ...ownerForm,
        booking_id: Number(ownerForm.booking_id),
      });
      setOwnerForm({ booking_id: '', subject: '', description: '' });
      setSelected(res.data.complaint);
      setSuccess('Pengaduan ke pemilik kos berhasil dikirim.');
      triggerReload();
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.errors?.[0]?.msg ||
          'Gagal mengirim pengaduan'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCreateAdminComplaint = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.post('/complaints', {
        target: 'admin',
        category: adminForm.category,
        subject: adminForm.subject,
        description: adminForm.description,
      });
      setAdminForm({ category: ADMIN_CATEGORIES[0], subject: '', description: '' });
      setSelected(res.data.complaint);
      setSuccess('Pengaduan Anda berhasil dikirim ke Admin JeJakos dan siap ditinjau.');
      triggerReload();
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.errors?.[0]?.msg ||
          'Gagal mengirim pengaduan ke Admin'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReply = async (event) => {
    event.preventDefault();
    if (!selected) return;
    setSaving(true);
    setError('');
    try {
      const res = await api.post(`/complaints/${selected.id}/responses`, {
        content: responseText,
      });
      setSelected(res.data.complaint);
      setResponseText('');
      triggerReload();
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal mengirim tanggapan');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (status) => {
    if (!selected) return;
    setSaving(true);
    setError('');
    try {
      const res = await api.put(`/complaints/${selected.id}/status`, { status });
      setSelected(res.data.complaint);
      triggerReload();
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal memperbarui status');
    } finally {
      setSaving(false);
    }
  };

  const renderBadge = (status) => {
    const meta = STATUS_META[status] || STATUS_META.open;
    const Icon = meta.icon;
    return (
      <span
        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${meta.badgeClass}`}
      >
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{meta.label}</span>
      </span>
    );
  };

  const currentList = activeChannel === 'admin' ? adminComplaints : ownerComplaints;
  const filteredComplaints =
    statusFilter === 'all'
      ? currentList
      : currentList.filter((item) => item.status === statusFilter);

  const ownerActiveCount = ownerComplaints.filter((c) => c.status !== 'resolved').length;
  const adminActiveCount = adminComplaints.filter((c) => c.status !== 'resolved').length;

  const canManageSelected = Boolean(
    selected && isPemilik && selected.target === 'owner'
  );

  return (
    <div className="flex-1 bg-[var(--jk-cream-50)] py-7 sm:py-8">
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
        {/* Editorial Header Panel + Dedicated Quick Action to Admin JeJakos */}
        <section className="rounded-[18px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-6 sm:p-7">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <p className="jk-label text-[var(--jk-sage-700)]">Pusat pengaduan JeJakos</p>
              <h1 className="jk-display mt-1.5 text-[clamp(1.6rem,2.2vw+0.8rem,2.3rem)] font-semibold leading-tight text-[var(--jk-ink)]">
                Pengaduan
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[var(--jk-ink-body)]">
                {isPemilik
                  ? 'Tanggapi pengaduan masuk dari penghuni kos Anda atau kirim laporan kendala platform langsung ke Admin JeJakos dalam satu halaman.'
                  : 'Kelola seluruh pengaduan Anda dalam satu tempat — laporkan kendala kamar ke pemilik kos atau sampaikan masalah akun dan platform ke Admin JeJakos.'}
              </p>
            </div>

            {activeChannel === 'owner' ? (
              <button
                type="button"
                onClick={() => switchChannel('admin', true)}
                className="jk-btn-primary inline-flex shrink-0 items-center gap-2 self-start text-xs sm:text-sm lg:self-auto"
              >
                <FiShield className="h-4 w-4" aria-hidden="true" />
                <span>Pengaduan ke Admin JeJakos</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => switchChannel('owner')}
                className="jk-btn-outline inline-flex shrink-0 items-center gap-2 self-start bg-[var(--jk-cream-50)] text-xs sm:text-sm lg:self-auto"
              >
                <FiHome className="h-4 w-4 text-[var(--jk-sage-700)]" aria-hidden="true" />
                <span>{isPemilik ? 'Lihat Pengaduan Penghuni' : 'Pengaduan ke Pemilik Kos'}</span>
              </button>
            )}
          </div>
        </section>

        {/* 2 Clear Destination Tabs */}
        <div
          role="tablist"
          aria-label="Pilih tujuan pengaduan"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeChannel === 'owner'}
            onClick={() => switchChannel('owner')}
            className={`relative flex items-start gap-3.5 rounded-[16px] border p-4 text-left transition-all ${
              activeChannel === 'owner'
                ? 'border-[var(--jk-sage-600)] bg-[var(--jk-sage-50)] shadow-xs'
                : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] hover:border-[var(--jk-sage-border)] hover:bg-[var(--jk-cream-100)]'
            }`}
          >
            {activeChannel === 'owner' && (
              <motion.span
                layoutId="complaint-channel-indicator"
                transition={shouldReduceMotion ? { duration: 0 } : JK_MOTION.springSnappy}
                className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-[var(--jk-sage-600)]"
                aria-hidden="true"
              />
            )}
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] ${
                activeChannel === 'owner'
                  ? 'bg-[var(--jk-sage-600)] text-white'
                  : 'bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]'
              }`}
            >
              <FiHome className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-sm font-bold text-[var(--jk-ink)]">
                  {isPemilik ? 'Pengaduan Penghuni' : 'Ke Pemilik Kos'}
                </strong>
                <span className="jk-tabular inline-flex items-center gap-1 rounded-full bg-[var(--jk-cream-200)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-ink-body)]">
                  {ownerComplaints.length} tiket
                  {ownerActiveCount > 0 ? ` (${ownerActiveCount} aktif)` : ''}
                </span>
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-[var(--jk-muted)]">
                {isPemilik
                  ? 'Tinjau, tanggapi, dan selesaikan kendala fasilitas dari penghuni kos Anda.'
                  : 'Laporkan kendala fasilitas atau lingkungan pada kamar yang sedang Anda tempati.'}
              </span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeChannel === 'admin'}
            onClick={() => switchChannel('admin')}
            className={`relative flex items-start gap-3.5 rounded-[16px] border p-4 text-left transition-all ${
              activeChannel === 'admin'
                ? 'border-[var(--jk-wood-500)] bg-[var(--jk-cream-100)] shadow-xs'
                : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] hover:border-[var(--jk-sage-border)] hover:bg-[var(--jk-cream-100)]'
            }`}
          >
            {activeChannel === 'admin' && (
              <motion.span
                layoutId="complaint-channel-indicator"
                transition={shouldReduceMotion ? { duration: 0 } : JK_MOTION.springSnappy}
                className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-[var(--jk-wood-500)]"
                aria-hidden="true"
              />
            )}
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] ${
                activeChannel === 'admin'
                  ? 'bg-[var(--jk-wood-500)] text-white'
                  : 'bg-[var(--jk-cream-200)] text-[var(--jk-wood-600)]'
              }`}
            >
              <FiShield className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-sm font-bold text-[var(--jk-ink)]">
                  Ke Admin JeJakos
                </strong>
                <span className="jk-tabular inline-flex items-center gap-1 rounded-full bg-[var(--jk-cream-200)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-ink-body)]">
                  {adminComplaints.length} tiket
                  {adminActiveCount > 0 ? ` (${adminActiveCount} aktif)` : ''}
                </span>
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-[var(--jk-muted)]">
                Kendala akun, pembayaran, pelanggaran listing kos, atau gangguan teknis platform.
              </span>
            </span>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-[14px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--jk-danger-text)]"
          >
            <FiAlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-[14px] border border-[var(--jk-success-text)]/25 bg-[var(--jk-success-bg)] px-4 py-3 text-sm font-medium text-[var(--jk-success-text)]"
          >
            <FiCheckCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{success}</span>
          </div>
        )}

        {/* Create Complaint Form: Owner Channel (Pencari only) */}
        {activeChannel === 'owner' && isPencari && (
          <section className="jk-card p-5 sm:p-6">
            <h2 className="jk-display text-lg font-semibold text-[var(--jk-ink)]">
              Buat pengaduan ke pemilik kos
            </h2>
            <p className="mt-0.5 text-xs text-[var(--jk-muted)]">
              Pilih kamar yang sedang Anda tempati lalu jelaskan kondisi kendala secara rinci.
            </p>

            {bookings.length > 0 ? (
              <form onSubmit={handleCreateOwnerComplaint} className="mt-5 grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor={`${idPrefix}-booking`}
                    className="block text-xs font-bold text-[var(--jk-ink)]"
                  >
                    Hunian aktif
                  </label>
                  <select
                    id={`${idPrefix}-booking`}
                    required
                    value={ownerForm.booking_id}
                    onChange={(e) => setOwnerForm({ ...ownerForm, booking_id: e.target.value })}
                    className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-2 text-sm text-[var(--jk-ink)]"
                  >
                    <option value="">Pilih hunian aktif</option>
                    {bookings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.kos?.name} - Kamar {b.room?.room_number || b.room_id}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor={`${idPrefix}-owner-subject`}
                    className="block text-xs font-bold text-[var(--jk-ink)]"
                  >
                    Subjek pengaduan
                  </label>
                  <input
                    id={`${idPrefix}-owner-subject`}
                    required
                    minLength={3}
                    maxLength={255}
                    value={ownerForm.subject}
                    onChange={(e) => setOwnerForm({ ...ownerForm, subject: e.target.value })}
                    placeholder="Contoh: AC kamar tidak dingin"
                    className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label
                    htmlFor={`${idPrefix}-owner-desc`}
                    className="block text-xs font-bold text-[var(--jk-ink)]"
                  >
                    Jelaskan kendala
                  </label>
                  <textarea
                    id={`${idPrefix}-owner-desc`}
                    required
                    minLength={10}
                    maxLength={5000}
                    rows={4}
                    value={ownerForm.description}
                    onChange={(e) => setOwnerForm({ ...ownerForm, description: e.target.value })}
                    placeholder="Sertakan lokasi, kondisi, dan waktu kendala mulai terjadi."
                    className="w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2.5 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
                  />
                </div>

                <div className="flex justify-end md:col-span-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="jk-btn-primary text-xs sm:text-sm"
                  >
                    {saving ? 'Mengirim...' : 'Kirim ke Pemilik Kos'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-4 flex flex-col justify-between gap-3 rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-4 sm:flex-row sm:items-center">
                <p className="text-sm text-[var(--jk-muted)]">
                  Form pengaduan ke pemilik kos tersedia otomatis setelah Anda memiliki hunian aktif. Untuk kendala akun atau platform, kirim langsung ke Admin JeJakos.
                </p>
                <button
                  type="button"
                  onClick={() => switchChannel('admin', true)}
                  className="jk-btn-outline shrink-0 self-start bg-[var(--jk-cream-50)] text-xs sm:self-auto"
                >
                  Ke Admin JeJakos
                </button>
              </div>
            )}
          </section>
        )}

        {/* Create Complaint Form: Admin Channel (Pencari & Pemilik) */}
        {activeChannel === 'admin' && (
          <section ref={adminFormRef} className="jk-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="jk-display text-lg font-semibold text-[var(--jk-ink)]">
                  Buat pengaduan ke Admin JeJakos
                </h2>
                <p className="mt-0.5 text-xs text-[var(--jk-muted)]">
                  Tidak memerlukan hunian aktif. Admin JeJakos akan meninjau dan membalas laporan Anda di halaman ini.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--jk-cream-200)] px-3 py-1 text-[11px] font-bold text-[var(--jk-wood-600)]">
                <FiShield className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Langsung ke Tim Admin</span>
              </span>
            </div>

            <form onSubmit={handleCreateAdminComplaint} className="mt-5 grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor={`${idPrefix}-admin-category`}
                  className="block text-xs font-bold text-[var(--jk-ink)]"
                >
                  Kategori pengaduan
                </label>
                <select
                  id={`${idPrefix}-admin-category`}
                  required
                  value={adminForm.category}
                  onChange={(e) => setAdminForm({ ...adminForm, category: e.target.value })}
                  className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-2 text-sm text-[var(--jk-ink)]"
                >
                  {ADMIN_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={`${idPrefix}-admin-subject`}
                  className="block text-xs font-bold text-[var(--jk-ink)]"
                >
                  Subjek pengaduan
                </label>
                <input
                  ref={adminSubjectInputRef}
                  id={`${idPrefix}-admin-subject`}
                  required
                  minLength={3}
                  maxLength={255}
                  value={adminForm.subject}
                  onChange={(e) => setAdminForm({ ...adminForm, subject: e.target.value })}
                  placeholder="Contoh: Foto listing kos tidak sesuai alamat"
                  className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label
                  htmlFor={`${idPrefix}-admin-desc`}
                  className="block text-xs font-bold text-[var(--jk-ink)]"
                >
                  Uraian pengaduan
                </label>
                <textarea
                  id={`${idPrefix}-admin-desc`}
                  required
                  minLength={10}
                  maxLength={5000}
                  rows={4}
                  value={adminForm.description}
                  onChange={(e) => setAdminForm({ ...adminForm, description: e.target.value })}
                  placeholder="Jelaskan kronologi, nama kos atau halaman terkait, dan waktu kejadian secara rinci."
                  className="w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2.5 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
                />
              </div>

              <div className="flex justify-end md:col-span-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="jk-btn-primary text-xs sm:text-sm"
                >
                  {saving ? 'Mengirim...' : 'Kirim ke Admin JeJakos'}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* History List */}
        <section className="space-y-4">
          <div className="flex flex-col justify-between gap-3 border-b border-[var(--jk-cream-300)] pb-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)]">
                {activeChannel === 'admin'
                  ? 'Riwayat pengaduan ke Admin'
                  : isPemilik
                    ? 'Daftar pengaduan penghuni'
                    : 'Riwayat pengaduan ke pemilik'}
              </h2>
              <p className="jk-tabular text-xs text-[var(--jk-muted)]">
                {filteredComplaints.length} tiket sesuai filter.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filter status pengaduan"
              className="flex flex-wrap gap-1.5"
            >
              {FILTER_TABS.map((tab) => {
                const isActive = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setStatusFilter(tab.id)}
                    className={`relative min-h-10 rounded-[10px] px-3.5 py-1.5 text-xs font-bold transition-colors ${
                      isActive
                        ? 'text-white'
                        : 'border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink-body)] hover:border-[var(--jk-sage-border)] hover:text-[var(--jk-ink)]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="complaints-status-filter-tab"
                        transition={shouldReduceMotion ? { duration: 0 } : JK_MOTION.springSnappy}
                        className="absolute inset-0 rounded-[10px] bg-[var(--jk-sage-600)]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3">
            {loading ? (
              [1, 2, 3].map((n) => (
                <div
                  key={n}
                  aria-hidden="true"
                  className="h-28 animate-pulse rounded-[16px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-200)]"
                />
              ))
            ) : filteredComplaints.length > 0 ? (
              filteredComplaints.map((item) => {
                const isAdminTicket = item.target === 'admin';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openDetail(item.id)}
                    className="jk-card jk-card-interactive w-full p-5 text-left"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="jk-tabular text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
                          {isAdminTicket
                            ? `Tiket #${item.id} / Admin JeJakos / ${item.category || 'Lainnya'}`
                            : `Tiket #${item.id} / ${item.booking?.kos_name || 'Kos'}`}
                        </p>
                        <h3 className="mt-1 truncate text-base font-bold text-[var(--jk-ink)]">
                          {item.subject}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--jk-ink-body)]">
                          {item.description}
                        </p>
                      </div>
                      {renderBadge(item.status)}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--jk-cream-300)] pt-3 text-xs text-[var(--jk-muted)]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[var(--jk-ink-body)]">
                          {isAdminTicket
                            ? 'Tujuan: Admin JeJakos'
                            : `Kamar ${item.booking?.room_number || item.booking?.room_id}${
                                isPemilik && item.reporter?.name ? ` / ${item.reporter.name}` : ''
                              }`}
                        </span>
                        {item.response_count > 0 && (
                          <span className="jk-tabular inline-flex items-center gap-1 rounded-full bg-[var(--jk-sage-100)] px-2 py-0.5 text-[11px] font-bold text-[var(--jk-sage-700)]">
                            <FiMessageSquare className="h-3 w-3" aria-hidden="true" />
                            <span>{item.response_count} balasan</span>
                          </span>
                        )}
                      </div>
                      <span className="jk-tabular">{formatDateTime(item.updated_at)}</span>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="space-y-2 rounded-[18px] border border-dashed border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] py-12 text-center">
                <FiFileText
                  className="mx-auto h-8 w-8 text-[var(--jk-sage-600)]"
                  aria-hidden="true"
                />
                <p className="text-sm font-bold text-[var(--jk-ink)]">
                  {activeChannel === 'admin'
                    ? 'Belum ada pengaduan ke Admin JeJakos.'
                    : 'Belum ada tiket pengaduan.'}
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Ticket Detail Modal */}
      <AnimatedModal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.subject || 'Detail Pengaduan'}
        subtitle={
          selected
            ? selected.target === 'admin'
              ? `Tiket #${selected.id} / Admin JeJakos / ${selected.category || 'Lainnya'}`
              : `Tiket #${selected.id} / ${selected.booking?.kos_name || 'Kos'} / Kamar ${
                  selected.booking?.room_number || selected.booking?.room_id
                }`
            : ''
        }
        maxWidthClass="max-w-2xl"
      >
        {selected && (
          <div className="space-y-5">
            <div className="rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {selected.target === 'admin' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[var(--jk-cream-200)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-wood-600)]">
                      {selected.category || 'Lainnya'}
                    </span>
                    <span className="jk-tabular text-xs text-[var(--jk-muted)]">
                      Dikirim {formatDateTime(selected.created_at)}
                    </span>
                  </div>
                ) : (
                  <p className="text-xs font-bold text-[var(--jk-ink)]">
                    Laporan oleh {selected.reporter?.name || 'Penghuni'}
                  </p>
                )}
                {renderBadge(selected.status)}
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--jk-ink-body)]">
                {selected.description}
              </p>
            </div>

            <div>
              <h3 className="jk-display text-lg font-semibold text-[var(--jk-ink)]">
                {selected.target === 'admin' ? 'Tanggapan Admin JeJakos' : 'Tanggapan'}
              </h3>
              <div className="mt-3 space-y-3">
                {selected.responses?.length > 0 ? (
                  selected.responses.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-[14px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-50)] p-4"
                    >
                      <div className="flex flex-wrap justify-between gap-2 text-xs">
                        <strong className="font-bold text-[var(--jk-ink)]">
                          {item.user?.name || (selected.target === 'admin' ? 'Admin JeJakos' : 'Pemilik Kos')}
                        </strong>
                        <span className="jk-tabular text-[var(--jk-muted)]">
                          {formatDateTime(item.created_at)}
                        </span>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--jk-ink-body)]">
                        {item.content}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="rounded-[12px] border border-dashed border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] px-4 py-5 text-center text-xs text-[var(--jk-muted)]">
                    {selected.target === 'admin'
                      ? 'Belum ada tanggapan dari Admin JeJakos. Tiket Anda sedang dalam antrean peninjauan.'
                      : 'Belum ada tanggapan untuk tiket ini.'}
                  </p>
                )}
              </div>
            </div>

            {canManageSelected && (
              <div className="space-y-4 border-t border-[var(--jk-cream-300)] pt-5">
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[var(--jk-ink)]">Perbarui status tiket</p>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(STATUS_META).map(([id, meta]) => {
                      const isCurrent = selected.status === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          disabled={saving || isCurrent}
                          onClick={() => handleUpdateStatus(id)}
                          className={`min-h-10 rounded-[10px] border px-3.5 py-2 text-xs font-bold transition-colors disabled:opacity-60 ${
                            isCurrent
                              ? meta.badgeClass
                              : 'border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] text-[var(--jk-ink)] hover:bg-[var(--jk-sage-50)]'
                          }`}
                        >
                          {meta.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <form onSubmit={handleReply} className="space-y-3">
                  <label
                    htmlFor={`${idPrefix}-reply`}
                    className="block text-xs font-bold text-[var(--jk-ink)]"
                  >
                    Tulis tanggapan penanganan
                  </label>
                  <textarea
                    id={`${idPrefix}-reply`}
                    required
                    rows={3}
                    value={responseText}
                    onChange={(e) => setResponseText(e.target.value)}
                    placeholder="Jelaskan tindakan perbaikan atau jadwal kunjungan teknisi..."
                    className="w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2.5 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={saving || !responseText.trim()}
                      className="jk-btn-primary text-xs sm:text-sm"
                    >
                      {saving ? 'Menyimpan...' : 'Kirim Tanggapan'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {selected.target === 'admin' && (
              <p className="rounded-[12px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-50)] px-4 py-3 text-xs leading-relaxed text-[var(--jk-ink-body)]">
                Pengaduan ini ditujukan langsung ke Admin JeJakos. Anda dapat memantau perubahan status dan balasan resmi Admin di halaman ini.
              </p>
            )}
          </div>
        )}
      </AnimatedModal>
    </div>
  );
}
