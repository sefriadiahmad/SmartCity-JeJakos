import { useEffect, useId, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  FiAlertTriangle,
  FiArrowDownLeft,
  FiArrowUpRight,
  FiCheckCircle,
  FiClock,
  FiEye,
  FiFileText,
  FiHome,
  FiMessageSquare,
  FiRotateCcw,
  FiSearch,
  FiShield,
} from 'react-icons/fi';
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

const TARGET_TABS = [
  { id: '', label: 'Semua Pengaduan' },
  { id: 'admin', label: 'Ke Admin JeJakos' },
  { id: 'owner', label: 'Ke Pemilik Kos' },
];

const EMPTY_SUMMARY = {
  total: 0,
  open: 0,
  in_progress: 0,
  incoming: 0,
  outgoing: 0,
  toAdmin: 0,
  toAdminIncoming: 0,
  toAdminOutgoing: 0,
  toOwner: 0,
  toOwnerIncoming: 0,
  toOwnerOutgoing: 0,
};

const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '-';

export default function ComplaintsTab() {
  const idPrefix = useId();
  const shouldReduceMotion = useReducedMotion();

  const [complaints, setComplaints] = useState([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [targetFilter, setTargetFilter] = useState('');
  const [flowFilter, setFlowFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [refreshTick, setRefreshTick] = useState(0);

  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [responseText, setResponseText] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalFeedback, setModalFeedback] = useState({ type: '', message: '' });

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '10' });
        if (targetFilter) params.append('target', targetFilter);
        if (flowFilter) params.append('flow', flowFilter);
        if (statusFilter) params.append('status', statusFilter);
        if (search.trim()) params.append('search', search.trim());

        const res = await api.get(`/admin/complaints?${params.toString()}`);
        if (active) {
          setComplaints(res.data?.complaints || []);
          setSummary(res.data?.summary || EMPTY_SUMMARY);
          setTotal(res.data?.total || 0);
          setTotalPages(Math.max(1, res.data?.totalPages || 1));
          setError('');
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.error || 'Gagal memuat data pemantauan pengaduan');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [page, targetFilter, flowFilter, statusFilter, search, refreshTick]);

  const openDetail = async (id) => {
    setDetailLoading(true);
    setResponseText('');
    setModalFeedback({ type: '', message: '' });
    setSelected({ id, loading: true });
    try {
      const res = await api.get(`/admin/complaints/${id}`);
      setSelected(res.data?.complaint || null);
    } catch (err) {
      setSelected(null);
      setError(err.response?.data?.error || 'Gagal memuat detail pengaduan');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleAdminStatusUpdate = async (nextStatus) => {
    if (!selected || selected.target !== 'admin') return;
    setSaving(true);
    setModalFeedback({ type: '', message: '' });
    try {
      const res = await api.put(`/admin/complaints/${selected.id}/status`, { status: nextStatus });
      setSelected(res.data?.complaint || selected);
      setModalFeedback({
        type: 'success',
        message: res.data?.message || 'Status pengaduan berhasil diperbarui.',
      });
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setModalFeedback({
        type: 'error',
        message: err.response?.data?.error || 'Gagal memperbarui status pengaduan.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAdminReply = async (event) => {
    event.preventDefault();
    if (!selected || selected.target !== 'admin' || !responseText.trim()) return;
    setSaving(true);
    setModalFeedback({ type: '', message: '' });
    try {
      const res = await api.post(`/admin/complaints/${selected.id}/responses`, {
        content: responseText,
      });
      setSelected(res.data?.complaint || selected);
      setResponseText('');
      setModalFeedback({
        type: 'success',
        message: res.data?.message || 'Tanggapan Admin berhasil dikirim.',
      });
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setModalFeedback({
        type: 'error',
        message:
          err.response?.data?.error ||
          err.response?.data?.errors?.[0]?.msg ||
          'Gagal mengirim tanggapan.',
      });
    } finally {
      setSaving(false);
    }
  };

  const resetFilters = () => {
    setTargetFilter('');
    setFlowFilter('');
    setStatusFilter('');
    setSearch('');
    setPage(1);
  };

  const hasActiveFilter = Boolean(targetFilter || flowFilter || statusFilter || search.trim());
  const canProcessSelected = Boolean(selected && !selected.loading && selected.target === 'admin');

  const renderStatusBadge = (status) => {
    const meta = STATUS_META[status] || STATUS_META.open;
    const Icon = meta.icon;
    return (
      <span
        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
      >
        <Icon className="h-3 w-3" aria-hidden="true" />
        <span>{meta.label}</span>
      </span>
    );
  };

  const renderFlowBadge = (flow) => {
    const isOutgoing = flow === 'outgoing';
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
          isOutgoing
            ? 'bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]'
            : 'bg-[var(--jk-warn-bg)] text-[var(--jk-warn-text)]'
        }`}
      >
        {isOutgoing ? (
          <>
            <FiArrowUpRight className="h-3 w-3" aria-hidden="true" />
            <span>Keluar / Selesai</span>
          </>
        ) : (
          <>
            <FiArrowDownLeft className="h-3 w-3" aria-hidden="true" />
            <span>Masuk</span>
          </>
        )}
      </span>
    );
  };

  const renderTargetBadge = (target) => {
    const isAdminTarget = target === 'admin';
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
          isAdminTarget
            ? 'bg-[var(--jk-cream-200)] text-[var(--jk-wood-600)]'
            : 'bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]'
        }`}
      >
        {isAdminTarget ? (
          <>
            <FiShield className="h-3 w-3" aria-hidden="true" />
            <span>Ke Admin</span>
          </>
        ) : (
          <>
            <FiHome className="h-3 w-3" aria-hidden="true" />
            <span>Ke Pemilik</span>
          </>
        )}
      </span>
    );
  };

  return (
    <div className="flex-1 bg-[var(--jk-cream-50)] py-7 sm:py-8">
      <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <header>
          <p className="jk-label text-[var(--jk-sage-700)]">Pusat pengaduan admin</p>
          <h1 className="jk-display mt-1 text-[clamp(1.6rem,2vw+0.8rem,2.2rem)] font-semibold leading-tight text-[var(--jk-ink)]">
            Pemantauan & Penanganan Pengaduan
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--jk-muted)]">
            Pantau arus pengaduan masuk dan keluar/selesai di seluruh platform. Admin dapat membalas dan memproses pengaduan khusus ke Admin JeJakos, sementara pengaduan ke pemilik kos bersifat hanya pantau.
          </p>
        </header>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-[14px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--jk-danger-text)]"
          >
            <FiAlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Monitoring KPI Cards (Incoming vs Outgoing, Admin vs Owner) */}
        <section
          aria-label="Ringkasan arus pengaduan"
          className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        >
          <button
            type="button"
            onClick={() => {
              setFlowFilter(flowFilter === 'incoming' ? '' : 'incoming');
              setStatusFilter('');
              setPage(1);
            }}
            className={`jk-card jk-card-interactive p-4 text-left ${
              flowFilter === 'incoming'
                ? 'border-[var(--jk-warn-fill)] bg-[var(--jk-warn-bg)]'
                : summary.incoming > 0
                  ? 'border-[var(--jk-warn-fill)]/40'
                  : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-warn-text)]">
                Pengaduan Masuk
              </p>
              <FiArrowDownLeft className="h-4 w-4 text-[var(--jk-warn-text)]" aria-hidden="true" />
            </div>
            <p className="jk-tabular mt-1.5 text-2xl font-extrabold text-[var(--jk-ink)]">
              {summary.incoming}
            </p>
            <p className="jk-tabular mt-0.5 text-xs text-[var(--jk-muted)]">
              {summary.open} baru, {summary.in_progress} ditangani
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setFlowFilter(flowFilter === 'outgoing' ? '' : 'outgoing');
              setStatusFilter('');
              setPage(1);
            }}
            className={`jk-card jk-card-interactive p-4 text-left ${
              flowFilter === 'outgoing'
                ? 'border-[var(--jk-sage-600)] bg-[var(--jk-sage-100)]'
                : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-success-text)]">
                Keluar / Selesai
              </p>
              <FiArrowUpRight className="h-4 w-4 text-[var(--jk-success-text)]" aria-hidden="true" />
            </div>
            <p className="jk-tabular mt-1.5 text-2xl font-extrabold text-[var(--jk-ink)]">
              {summary.outgoing}
            </p>
            <p className="mt-0.5 text-xs text-[var(--jk-muted)]">Tiket sudah terselesaikan</p>
          </button>

          <button
            type="button"
            onClick={() => {
              setTargetFilter(targetFilter === 'admin' ? '' : 'admin');
              setPage(1);
            }}
            className={`jk-card jk-card-interactive p-4 text-left ${
              targetFilter === 'admin'
                ? 'border-[var(--jk-wood-500)] bg-[var(--jk-cream-200)]'
                : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-wood-600)]">
                Ke Admin JeJakos
              </p>
              <FiShield className="h-4 w-4 text-[var(--jk-wood-600)]" aria-hidden="true" />
            </div>
            <p className="jk-tabular mt-1.5 text-2xl font-extrabold text-[var(--jk-ink)]">
              {summary.toAdmin}
            </p>
            <p className="jk-tabular mt-0.5 text-xs text-[var(--jk-muted)]">
              {summary.toAdminIncoming} masuk, {summary.toAdminOutgoing} selesai
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setTargetFilter(targetFilter === 'owner' ? '' : 'owner');
              setPage(1);
            }}
            className={`jk-card jk-card-interactive p-4 text-left ${
              targetFilter === 'owner'
                ? 'border-[var(--jk-sage-600)] bg-[var(--jk-sage-100)]'
                : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--jk-sage-700)]">
                Ke Pemilik Kos
              </p>
              <FiHome className="h-4 w-4 text-[var(--jk-sage-700)]" aria-hidden="true" />
            </div>
            <p className="jk-tabular mt-1.5 text-2xl font-extrabold text-[var(--jk-ink)]">
              {summary.toOwner}
            </p>
            <p className="jk-tabular mt-0.5 text-xs text-[var(--jk-muted)]">
              {summary.toOwnerIncoming} masuk, {summary.toOwnerOutgoing} selesai
            </p>
          </button>
        </section>

        {/* Target Switcher + Filter Bar */}
        <div className="jk-card space-y-4 p-4">
          <div className="flex flex-col justify-between gap-3 border-b border-[var(--jk-cream-300)] pb-3 sm:flex-row sm:items-center">
            <div
              role="tablist"
              aria-label="Filter tujuan pengaduan"
              className="flex flex-wrap gap-1.5"
            >
              {TARGET_TABS.map((tab) => {
                const isActive = targetFilter === tab.id;
                return (
                  <button
                    key={tab.id || 'all'}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setTargetFilter(tab.id);
                      setPage(1);
                    }}
                    className={`relative min-h-10 rounded-[10px] px-3.5 py-1.5 text-xs font-bold transition-colors ${
                      isActive
                        ? 'text-white'
                        : 'border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink-body)] hover:border-[var(--jk-sage-border)] hover:text-[var(--jk-ink)]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="admin-monitor-target-tab"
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
            <span className="jk-tabular text-xs font-semibold text-[var(--jk-muted)]">
              Menampilkan {total} tiket pengaduan
            </span>
          </div>

          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <label htmlFor={`${idPrefix}-search`} className="sr-only">
                Cari subjek, pelapor, kategori, atau nama kos
              </label>
              <FiSearch
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--jk-muted)]"
                aria-hidden="true"
              />
              <input
                id={`${idPrefix}-search`}
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari subjek, nama pelapor, kategori, atau kos..."
                className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] py-2 pl-10 pr-3.5 text-xs text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)] sm:text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor={`${idPrefix}-flow`} className="sr-only">
                Filter arus pengaduan
              </label>
              <select
                id={`${idPrefix}-flow`}
                value={flowFilter}
                onChange={(e) => {
                  setFlowFilter(e.target.value);
                  setStatusFilter('');
                  setPage(1);
                }}
                className="min-h-11 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-2 text-xs font-semibold text-[var(--jk-ink)]"
              >
                <option value="">Semua Arus</option>
                <option value="incoming">Pengaduan Masuk (Aktif)</option>
                <option value="outgoing">Pengaduan Keluar / Selesai</option>
              </select>

              <label htmlFor={`${idPrefix}-status`} className="sr-only">
                Filter status pengaduan
              </label>
              <select
                id={`${idPrefix}-status`}
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="min-h-11 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-2 text-xs font-semibold text-[var(--jk-ink)]"
              >
                <option value="">Semua Status</option>
                <option value="open">Baru</option>
                <option value="in_progress">Ditangani</option>
                <option value="resolved">Selesai</option>
              </select>

              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] px-3 py-2 text-xs font-bold text-[var(--jk-ink)] hover:bg-[var(--jk-sage-50)]"
                >
                  <FiRotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Table (Desktop) + Cards (Mobile) */}
        <div className="jk-card overflow-hidden">
          {loading ? (
            <div role="status" className="space-y-3 p-6">
              <span className="sr-only">Memuat daftar pengaduan...</span>
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  aria-hidden="true"
                  className="h-16 animate-pulse rounded-[12px] bg-[var(--jk-cream-200)]"
                />
              ))}
            </div>
          ) : complaints.length === 0 ? (
            <div className="py-16 text-center">
              <FiFileText
                className="mx-auto mb-2 h-8 w-8 text-[var(--jk-sage-600)]"
                aria-hidden="true"
              />
              <p className="text-sm font-bold text-[var(--jk-ink)]">
                Tidak ada pengaduan sesuai filter
              </p>
              <p className="mt-1 text-xs text-[var(--jk-muted)]">
                Coba ubah filter tujuan, arus, atau kata kunci pencarian.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="jk-table-header">
                      <th className="px-4 py-3">Tiket & Subjek</th>
                      <th className="px-4 py-3">Tujuan & Konteks</th>
                      <th className="px-4 py-3">Pelapor</th>
                      <th className="px-4 py-3">Arus</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Pembaruan</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--jk-cream-300)]">
                    {complaints.map((item) => {
                      const isAdminTicket = item.target === 'admin';
                      return (
                        <tr key={item.id} className="hover:bg-[var(--jk-sage-50)]">
                          <td className="max-w-xs px-4 py-3">
                            <p className="jk-tabular text-[11px] font-bold text-[var(--jk-muted)]">
                              Tiket #{item.id}
                            </p>
                            <p className="mt-0.5 truncate font-bold text-[var(--jk-ink)]">
                              {item.subject}
                            </p>
                            <p className="mt-0.5 line-clamp-1 text-[11px] text-[var(--jk-muted)]">
                              {item.description}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <div className="space-y-1">
                              {renderTargetBadge(item.target)}
                              <p className="text-[11px] font-semibold text-[var(--jk-ink-body)]">
                                {isAdminTicket
                                  ? item.category || 'Lainnya'
                                  : `${item.booking?.kos_name || 'Kos'} / Kamar ${
                                      item.booking?.room_number || item.booking?.room_id || '-'
                                    }`}
                              </p>
                              {!isAdminTicket && item.booking?.owner_name && (
                                <p className="text-[11px] text-[var(--jk-muted)]">
                                  Pemilik: {item.booking.owner_name}
                                </p>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-bold text-[var(--jk-ink)]">
                              {item.reporter?.name || 'Pengguna'}
                            </p>
                            <p className="text-[11px] text-[var(--jk-muted)]">
                              {item.reporter?.email}
                            </p>
                            {item.reporter?.role && (
                              <span className="mt-1 inline-block rounded-full bg-[var(--jk-cream-100)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--jk-ink-body)]">
                                {item.reporter.role}
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            {renderFlowBadge(item.flow)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            {renderStatusBadge(item.status)}
                          </td>
                          <td className="jk-tabular whitespace-nowrap px-4 py-3 text-[var(--jk-muted)]">
                            <p>{formatDateTime(item.updated_at)}</p>
                            <p className="mt-0.5 text-[11px]">
                              {item.response_count} tanggapan
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => openDetail(item.id)}
                              className={`inline-flex min-h-9 items-center gap-1.5 rounded-[9px] px-3 py-1.5 text-xs font-bold transition-colors ${
                                isAdminTicket
                                  ? 'bg-[var(--jk-sage-600)] text-white hover:bg-[var(--jk-sage-700)]'
                                  : 'border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] text-[var(--jk-ink)] hover:bg-[var(--jk-sage-100)]'
                              }`}
                            >
                              {isAdminTicket ? (
                                <>
                                  <FiMessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Proses</span>
                                </>
                              ) : (
                                <>
                                  <FiEye className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Pantau</span>
                                </>
                              )}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List */}
              <div className="divide-y divide-[var(--jk-cream-300)] md:hidden">
                {complaints.map((item) => {
                  const isAdminTicket = item.target === 'admin';
                  return (
                    <div key={item.id} className="space-y-3 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="jk-tabular text-[11px] font-bold text-[var(--jk-muted)]">
                            #{item.id}
                          </span>
                          {renderTargetBadge(item.target)}
                          {renderFlowBadge(item.flow)}
                        </div>
                        {renderStatusBadge(item.status)}
                      </div>

                      <div>
                        <h3 className="text-sm font-bold text-[var(--jk-ink)]">{item.subject}</h3>
                        <p className="mt-1 line-clamp-2 text-xs text-[var(--jk-ink-body)]">
                          {item.description}
                        </p>
                      </div>

                      <div className="space-y-1 rounded-[10px] bg-[var(--jk-cream-100)] p-3 text-xs text-[var(--jk-muted)]">
                        <p>
                          <strong className="text-[var(--jk-ink)]">Pelapor:</strong>{' '}
                          {item.reporter?.name} ({item.reporter?.role})
                        </p>
                        <p>
                          <strong className="text-[var(--jk-ink)]">Konteks:</strong>{' '}
                          {isAdminTicket
                            ? `Admin JeJakos / ${item.category || 'Lainnya'}`
                            : `${item.booking?.kos_name || 'Kos'} / Kamar ${
                                item.booking?.room_number || item.booking?.room_id || '-'
                              }`}
                        </p>
                        <p className="jk-tabular">
                          <strong className="text-[var(--jk-ink)]">Diperbarui:</strong>{' '}
                          {formatDateTime(item.updated_at)} ({item.response_count} tanggapan)
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => openDetail(item.id)}
                        className={`inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[10px] px-3 py-2 text-xs font-bold transition-colors ${
                          isAdminTicket
                            ? 'bg-[var(--jk-sage-600)] text-white hover:bg-[var(--jk-sage-700)]'
                            : 'border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] text-[var(--jk-ink)] hover:bg-[var(--jk-sage-50)]'
                        }`}
                      >
                        {isAdminTicket ? (
                          <>
                            <FiMessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Proses & Balas Pengaduan</span>
                          </>
                        ) : (
                          <>
                            <FiEye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Lihat Detail Pantauan</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-[var(--jk-cream-300)] px-4 py-3">
                  <span className="jk-tabular text-xs text-[var(--jk-muted)]">
                    Halaman {page} dari {totalPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="min-h-10 rounded-[9px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 text-xs font-bold text-[var(--jk-ink)] hover:bg-[var(--jk-sage-50)] disabled:opacity-50"
                    >
                      Sebelumnya
                    </button>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="min-h-10 rounded-[9px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 text-xs font-bold text-[var(--jk-ink)] hover:bg-[var(--jk-sage-50)] disabled:opacity-50"
                    >
                      Berikutnya
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Detail Modal: Actionable for target='admin', Read-Only for target='owner' */}
      <AnimatedModal
        isOpen={Boolean(selected)}
        onClose={() => {
          setSelected(null);
          setModalFeedback({ type: '', message: '' });
          setResponseText('');
        }}
        title={selected?.loading ? 'Memuat Detail...' : selected?.subject || 'Detail Pengaduan'}
        subtitle={
          selected && !selected.loading
            ? selected.target === 'admin'
              ? `Tiket #${selected.id} / Pengaduan ke Admin JeJakos / ${selected.category || 'Lainnya'}`
              : `Tiket #${selected.id} / ${selected.booking?.kos_name || 'Kos'} / Kamar ${
                  selected.booking?.room_number || selected.booking?.room_id || '-'
                }`
            : ''
        }
        maxWidthClass="max-w-2xl"
      >
        {detailLoading || selected?.loading ? (
          <div className="space-y-3 py-4" role="status">
            <span className="sr-only">Memuat detail pengaduan...</span>
            <div className="h-24 animate-pulse rounded-[12px] bg-[var(--jk-cream-200)]" />
            <div className="h-16 animate-pulse rounded-[12px] bg-[var(--jk-cream-200)]" />
          </div>
        ) : (
          selected && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                {renderTargetBadge(selected.target)}
                {renderFlowBadge(selected.flow)}
                {renderStatusBadge(selected.status)}
              </div>

              {modalFeedback.message && (
                <div
                  role={modalFeedback.type === 'error' ? 'alert' : 'status'}
                  className={`flex items-center gap-2 rounded-[12px] border px-3.5 py-2.5 text-xs font-semibold ${
                    modalFeedback.type === 'success'
                      ? 'border-[var(--jk-success-text)]/25 bg-[var(--jk-success-bg)] text-[var(--jk-success-text)]'
                      : 'border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)]'
                  }`}
                >
                  {modalFeedback.type === 'success' ? (
                    <FiCheckCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <FiAlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{modalFeedback.message}</span>
                </div>
              )}

              <div className="grid gap-3 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-4 text-xs sm:grid-cols-2">
                <div>
                  <p className="font-bold uppercase tracking-wider text-[var(--jk-muted)]">Pelapor</p>
                  <p className="mt-1 font-bold text-[var(--jk-ink)]">
                    {selected.reporter?.name || 'Pengguna'}{' '}
                    {selected.reporter?.role ? `(${selected.reporter.role})` : ''}
                  </p>
                  <p className="text-[var(--jk-muted)]">{selected.reporter?.email}</p>
                </div>

                <div>
                  <p className="font-bold uppercase tracking-wider text-[var(--jk-muted)]">
                    {selected.target === 'admin' ? 'Kategori Laporan' : 'Properti & Pemilik Kos'}
                  </p>
                  {selected.target === 'admin' ? (
                    <p className="mt-1 font-bold text-[var(--jk-ink)]">
                      {selected.category || 'Lainnya'}
                    </p>
                  ) : (
                    <>
                      <p className="mt-1 font-bold text-[var(--jk-ink)]">
                        {selected.booking?.kos_name || 'Kos'} / Kamar{' '}
                        {selected.booking?.room_number || selected.booking?.room_id || '-'}
                      </p>
                      <p className="text-[var(--jk-muted)]">
                        Pemilik: {selected.booking?.owner_name || '-'}
                      </p>
                    </>
                  )}
                </div>

                <div className="jk-tabular">
                  <p className="font-bold uppercase tracking-wider text-[var(--jk-muted)]">
                    Waktu Masuk
                  </p>
                  <p className="mt-0.5 text-[var(--jk-ink-body)]">
                    {formatDateTime(selected.created_at)}
                  </p>
                </div>

                <div className="jk-tabular">
                  <p className="font-bold uppercase tracking-wider text-[var(--jk-muted)]">
                    Pembaruan Terakhir
                  </p>
                  <p className="mt-0.5 text-[var(--jk-ink-body)]">
                    {formatDateTime(selected.updated_at)}
                  </p>
                </div>
              </div>

              <div className="rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] p-4">
                <p className="text-xs font-bold text-[var(--jk-ink)]">Isi Pengaduan</p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--jk-ink-body)]">
                  {selected.description}
                </p>
              </div>

              <div>
                <h3 className="jk-display text-lg font-semibold text-[var(--jk-ink)]">
                  Riwayat Tanggapan ({selected.responses?.length || 0})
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
                            {item.user?.name}
                            {item.user?.role ? ` (${item.user.role})` : ''}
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
                      Belum ada tanggapan pada tiket ini.
                    </p>
                  )}
                </div>
              </div>

              {canProcessSelected ? (
                <div className="space-y-4 border-t border-[var(--jk-cream-300)] pt-5">
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-[var(--jk-ink)]">
                      Proses & perbarui status tiket
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(STATUS_META).map(([statusId, meta]) => {
                        const isCurrent = selected.status === statusId;
                        return (
                          <button
                            key={statusId}
                            type="button"
                            disabled={saving || isCurrent}
                            onClick={() => handleAdminStatusUpdate(statusId)}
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

                  <form onSubmit={handleAdminReply} className="space-y-3">
                    <label
                      htmlFor={`${idPrefix}-admin-reply`}
                      className="block text-xs font-bold text-[var(--jk-ink)]"
                    >
                      Balas pengaduan sebagai Admin JeJakos
                    </label>
                    <textarea
                      id={`${idPrefix}-admin-reply`}
                      required
                      rows={3}
                      maxLength={5000}
                      value={responseText}
                      onChange={(e) => setResponseText(e.target.value)}
                      placeholder="Tuliskan hasil peninjauan, tindak lanjut, atau solusi dari Admin JeJakos..."
                      className="w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2.5 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={saving || !responseText.trim()}
                        className="jk-btn-primary text-xs sm:text-sm"
                      >
                        {saving ? 'Menyimpan...' : 'Kirim Tanggapan Admin'}
                      </button>
                    </div>
                  </form>
                </div>
              ) : (
                <div className="flex items-start gap-2.5 rounded-[12px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] px-4 py-3 text-xs text-[var(--jk-ink-body)]">
                  <FiEye className="mt-0.5 h-4 w-4 shrink-0 text-[var(--jk-sage-700)]" aria-hidden="true" />
                  <span>
                    Mode pemantauan (hanya baca): Pengaduan ke pemilik kos hanya dipantau oleh Admin tanpa mengubah status atau mengirim tanggapan.
                  </span>
                </div>
              )}
            </div>
          )
        )}
      </AnimatedModal>
    </div>
  );
}
