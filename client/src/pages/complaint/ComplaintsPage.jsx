import { useEffect, useId, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { FiAlertTriangle, FiCheckCircle, FiClock, FiFileText } from 'react-icons/fi';
import useAuth from '../../hooks/useAuth';
import api from '../../services/api';
import { JK_MOTION } from '../../lib/gsap';
import AnimatedModal from '../../components/common/AnimatedModal';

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
  const shouldReduceMotion = useReducedMotion();
  const idPrefix = useId();

  const [complaints, setComplaints] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [form, setForm] = useState({ booking_id: '', subject: '', description: '' });
  const [responseText, setResponseText] = useState('');

  const canCreate = user?.role === 'pencari';
  const canManage = ['pemilik', 'admin'].includes(user?.role);

  useEffect(() => {
    let active = true;
    api
      .get('/complaints', {
        params: { limit: 100, ...(filter !== 'all' && { status: filter }) },
      })
      .then((res) => {
        if (active) {
          setComplaints(res.data?.complaints || []);
          setError('');
        }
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
  }, [filter, refreshTick]);

  useEffect(() => {
    if (!canCreate) return;
    api
      .get('/bookings', { params: { status: 'active', limit: 100 } })
      .then((res) => setBookings(res.data?.bookings || []))
      .catch(() => {});
  }, [canCreate]);

  const handleFilterChange = (nextFilter) => {
    if (nextFilter === filter) return;
    setLoading(true);
    setFilter(nextFilter);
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

  const handleCreate = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await api.post('/complaints', {
        ...form,
        booking_id: Number(form.booking_id),
      });
      setForm({ booking_id: '', subject: '', description: '' });
      setSelected(res.data.complaint);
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

  return (
    <div className="flex-1 bg-[var(--jk-cream-50)] py-7 sm:py-8">
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
        {/* Sage-100 Editorial Header Panel */}
        <section className="rounded-[18px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-6 sm:p-7">
          <p className="jk-label text-[var(--jk-sage-700)]">Pusat bantuan hunian</p>
          <h1 className="jk-display mt-1.5 text-[clamp(1.6rem,2.2vw+0.8rem,2.3rem)] font-semibold leading-tight text-[var(--jk-ink)]">
            Tiket Pengaduan
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[var(--jk-ink-body)]">
            Catat kendala fasilitas atau lingkungan hunian Anda, lalu pantau tindak lanjut pemilik kos secara transparan dalam satu alur.
          </p>
        </section>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-[14px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--jk-danger-text)]"
          >
            <FiAlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Create Complaint Form (Pencari only) */}
        {canCreate && (
          <section className="jk-card p-5 sm:p-6">
            <h2 className="jk-display text-lg font-semibold text-[var(--jk-ink)]">
              Buat pengaduan baru
            </h2>
            <p className="mt-0.5 text-xs text-[var(--jk-muted)]">
              Pilih kamar yang sedang Anda tempati lalu jelaskan kondisi kendala secara rinci.
            </p>

            {bookings.length > 0 ? (
              <form onSubmit={handleCreate} className="mt-5 grid gap-4 md:grid-cols-2">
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
                    value={form.booking_id}
                    onChange={(e) => setForm({ ...form, booking_id: e.target.value })}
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
                    htmlFor={`${idPrefix}-subject`}
                    className="block text-xs font-bold text-[var(--jk-ink)]"
                  >
                    Subjek pengaduan
                  </label>
                  <input
                    id={`${idPrefix}-subject`}
                    required
                    minLength={3}
                    maxLength={255}
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    placeholder="Contoh: AC kamar tidak dingin"
                    className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label
                    htmlFor={`${idPrefix}-desc`}
                    className="block text-xs font-bold text-[var(--jk-ink)]"
                  >
                    Jelaskan kendala
                  </label>
                  <textarea
                    id={`${idPrefix}-desc`}
                    required
                    minLength={10}
                    maxLength={5000}
                    rows={4}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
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
                    {saving ? 'Mengirim...' : 'Kirim Pengaduan'}
                  </button>
                </div>
              </form>
            ) : (
              <p className="mt-4 rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] px-4 py-3 text-sm text-[var(--jk-muted)]">
                Form pengaduan tersedia secara otomatis setelah Anda memiliki status hunian aktif.
              </p>
            )}
          </section>
        )}

        {/* History List */}
        <section className="space-y-4">
          <div className="flex flex-col justify-between gap-3 border-b border-[var(--jk-cream-300)] pb-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)]">
                Riwayat tiket
              </h2>
              <p className="jk-tabular text-xs text-[var(--jk-muted)]">
                {complaints.length} tiket sesuai filter.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filter status pengaduan"
              className="flex flex-wrap gap-1.5"
            >
              {FILTER_TABS.map((tab) => {
                const isActive = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleFilterChange(tab.id)}
                    className={`relative min-h-10 rounded-[10px] px-3.5 py-1.5 text-xs font-bold transition-colors ${
                      isActive
                        ? 'text-white'
                        : 'border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink-body)] hover:border-[var(--jk-sage-border)] hover:text-[var(--jk-ink)]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="complaints-filter-tab"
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
            ) : complaints.length > 0 ? (
              complaints.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openDetail(item.id)}
                  className="jk-card jk-card-interactive w-full p-5 text-left"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="jk-tabular text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
                        Tiket #{item.id} / {item.booking?.kos_name}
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

                  <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-[var(--jk-cream-300)] pt-3 text-xs text-[var(--jk-muted)]">
                    <span className="font-semibold text-[var(--jk-ink-body)]">
                      Kamar {item.booking?.room_number || item.booking?.room_id}
                    </span>
                    <span className="jk-tabular">{formatDateTime(item.updated_at)}</span>
                  </div>
                </button>
              ))
            ) : (
              <div className="space-y-2 rounded-[18px] border border-dashed border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] py-12 text-center">
                <FiFileText
                  className="mx-auto h-8 w-8 text-[var(--jk-sage-600)]"
                  aria-hidden="true"
                />
                <p className="text-sm font-bold text-[var(--jk-ink)]">
                  Belum ada tiket pengaduan.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Ticket Detail Modal using AnimatedModal */}
      <AnimatedModal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.subject || 'Detail Pengaduan'}
        subtitle={
          selected
            ? `Tiket #${selected.id} / ${selected.booking?.kos_name || 'Kos'} / Kamar ${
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
                <p className="text-xs font-bold text-[var(--jk-ink)]">
                  Laporan oleh {selected.reporter?.name || 'Penghuni'}
                </p>
                {renderBadge(selected.status)}
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--jk-ink-body)]">
                {selected.description}
              </p>
            </div>

            <div>
              <h3 className="jk-display text-lg font-semibold text-[var(--jk-ink)]">Tanggapan</h3>
              <div className="mt-3 space-y-3">
                {selected.responses?.length > 0 ? (
                  selected.responses.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-[14px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-50)] p-4"
                    >
                      <div className="flex flex-wrap justify-between gap-2 text-xs">
                        <strong className="font-bold text-[var(--jk-ink)]">
                          {item.user?.name}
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
                    Belum ada tanggapan untuk tiket ini.
                  </p>
                )}
              </div>
            </div>

            {canManage && (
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
          </div>
        )}
      </AnimatedModal>
    </div>
  );
}
