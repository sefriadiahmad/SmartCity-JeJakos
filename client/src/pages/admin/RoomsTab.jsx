import { useState, useEffect, useId } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  FiAlertTriangle,
  FiCalendar,
  FiCheck,
  FiCheckCircle,
  FiExternalLink,
  FiGrid,
  FiHome,
  FiLayers,
  FiList,
  FiMapPin,
  FiRotateCcw,
  FiSearch,
  FiTag,
  FiUser,
  FiX,
} from 'react-icons/fi';
import api from '../../services/api';
import { formatCurrency } from '../../utils/formatCurrency';
import { getPhotoUrl } from '../../utils/imageUrl';
import { JK_MOTION } from '../../lib/gsap';

const EMPTY_SUMMARY = {
  total: 0,
  available: 0,
  occupied: 0,
  bulananCount: 0,
  tahunanCount: 0,
  avgPrice: 0,
  minPrice: 0,
  maxPrice: 0,
  kosCount: 0,
};

const AVAIL_TABS = [
  { id: '', label: 'Semua Kamar', countKey: 'total' },
  { id: 'true', label: 'Tersedia', countKey: 'available' },
  { id: 'false', label: 'Terisi', countKey: 'occupied' },
];

const TYPE_STYLES = {
  putra: 'bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]',
  putri: 'bg-[var(--jk-cream-200)] text-[var(--jk-wood-600)]',
  campur: 'bg-[var(--jk-cream-100)] text-[var(--jk-ink)]',
};

function RoomThumb({ src, alt, variant = 'square' }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (variant === 'banner') {
    if (!showImage) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[var(--jk-sage-100)] text-[var(--jk-sage-600)]">
          <FiLayers className="h-7 w-7" aria-hidden="true" />
          <span className="mt-1 text-[11px] font-semibold">Belum ada foto kamar</span>
        </div>
      );
    }
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFailedSrc(src)}
        className="h-full w-full object-cover"
      />
    );
  }

  if (!showImage) {
    return (
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[var(--jk-cream-300)] bg-[var(--jk-sage-100)] text-[var(--jk-sage-600)]">
        <FiLayers className="h-4 w-4" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={44}
      height={44}
      onError={() => setFailedSrc(src)}
      className="h-11 w-11 shrink-0 rounded-[10px] border border-[var(--jk-cream-300)] object-cover"
    />
  );
}

export default function RoomsTab() {
  const idPrefix = useId();
  const shouldReduceMotion = useReducedMotion();

  const [rooms, setRooms] = useState([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [availFilter, setAvailFilter] = useState('');
  const [periodFilter, setPeriodFilter] = useState('');
  const [kosTypeFilter, setKosTypeFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'grid'

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: viewMode === 'grid' ? '12' : '10',
        });
        if (availFilter !== '') params.append('is_available', availFilter);
        if (periodFilter) params.append('pay_period', periodFilter);
        if (kosTypeFilter) params.append('kos_type', kosTypeFilter);
        if (search.trim()) params.append('search', search.trim());
        if (sortBy && sortBy !== 'newest') params.append('sort', sortBy);

        const res = await api.get(`/admin/rooms?${params.toString()}`);
        if (active) {
          setRooms(res.data?.data || []);
          setSummary(res.data?.summary || EMPTY_SUMMARY);
          setTotalPages(Math.max(1, res.data?.totalPages || 1));
          setTotal(res.data?.total || 0);
          setError('');
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.error || 'Gagal memuat daftar kamar');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [page, availFilter, periodFilter, kosTypeFilter, search, sortBy, viewMode]);

  const resetFilters = () => {
    setAvailFilter('');
    setPeriodFilter('');
    setKosTypeFilter('');
    setSortBy('newest');
    setSearch('');
    setPage(1);
  };

  const hasFilters = Boolean(
    availFilter !== '' || periodFilter || kosTypeFilter || search.trim() || sortBy !== 'newest'
  );

  const occupancyPct =
    summary.total > 0 ? Math.round((summary.occupied / summary.total) * 100) : 0;

  const renderAvailabilityBadge = (isAvailable) =>
    isAvailable ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-success-text)]">
        <FiCheck className="h-3 w-3" aria-hidden="true" />
        <span>Tersedia</span>
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-cream-200)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-muted)]">
        <FiX className="h-3 w-3" aria-hidden="true" />
        <span>Terisi</span>
      </span>
    );

  const renderKosStatusNote = (r) => {
    if (r.owner_is_deleted) {
      return (
        <span className="inline-flex items-center rounded-full border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--jk-danger-text)]">
          Pemilik Nonaktif
        </span>
      );
    }
    if (r.kos_status === 'inactive' || !r.kos_is_approved) {
      return (
        <span className="inline-flex items-center rounded-full bg-[var(--jk-warn-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--jk-warn-text)]">
          Kos Nonaktif / Pending
        </span>
      );
    }
    return null;
  };

  return (
    <div className="flex-1 bg-[var(--jk-cream-50)] py-7 sm:py-8">
      <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <header>
          <p className="jk-label text-[var(--jk-sage-700)]">Audit inventaris kamar</p>
          <h1 className="jk-display mt-1 text-[clamp(1.6rem,2vw+0.8rem,2.2rem)] font-semibold leading-tight text-[var(--jk-ink)]">
            Daftar Kamar Lintas Kos
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--jk-muted)]">
            Pantau ketersediaan unit, tarif sewa, periode pembayaran, dan sebaran kamar di seluruh properti kos JeJakos Jambi.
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

        {/* Interactive KPI Strip */}
        <section
          aria-label="Ringkasan inventaris kamar"
          className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        >
          <button
            type="button"
            onClick={() => {
              setAvailFilter('');
              setPage(1);
            }}
            className={`jk-card jk-card-interactive p-4 text-left ${
              availFilter === '' ? 'border-[var(--jk-sage-600)] bg-[var(--jk-sage-50)]' : ''
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
              <span>Total Unit Kamar</span>
              <FiLayers className="h-4 w-4 text-[var(--jk-sage-600)]" aria-hidden="true" />
            </div>
            <p className="jk-tabular mt-1.5 text-2xl font-extrabold text-[var(--jk-ink)]">
              {summary.total}
            </p>
            <p className="jk-tabular mt-0.5 text-xs text-[var(--jk-muted)]">
              Tersebar di {summary.kosCount} properti kos
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setAvailFilter('true');
              setPage(1);
            }}
            className={`jk-card jk-card-interactive p-4 text-left ${
              availFilter === 'true'
                ? 'border-[var(--jk-sage-600)] bg-[var(--jk-sage-100)]'
                : ''
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--jk-success-text)]">
              <span>Tersedia</span>
              <FiCheckCircle className="h-4 w-4 text-[var(--jk-success-text)]" aria-hidden="true" />
            </div>
            <p className="jk-tabular mt-1.5 text-2xl font-extrabold text-[var(--jk-ink)]">
              {summary.available}
            </p>
            <p className="mt-0.5 text-xs text-[var(--jk-muted)]">Unit siap huni saat ini</p>
          </button>

          <button
            type="button"
            onClick={() => {
              setAvailFilter('false');
              setPage(1);
            }}
            className={`jk-card jk-card-interactive p-4 text-left ${
              availFilter === 'false'
                ? 'border-[var(--jk-wood-500)] bg-[var(--jk-cream-200)]'
                : ''
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--jk-wood-600)]">
              <span>Terisi / Penuh</span>
              <FiHome className="h-4 w-4 text-[var(--jk-wood-600)]" aria-hidden="true" />
            </div>
            <p className="jk-tabular mt-1.5 text-2xl font-extrabold text-[var(--jk-ink)]">
              {summary.occupied}
            </p>
            <p className="jk-tabular mt-0.5 text-xs text-[var(--jk-muted)]">
              Okupansi {occupancyPct}% lintas kos
            </p>
          </button>

          <div className="jk-card p-4">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--jk-muted)]">
              <span>Rata-rata Tarif</span>
              <FiTag className="h-4 w-4 text-[var(--jk-wood-500)]" aria-hidden="true" />
            </div>
            <p className="jk-tabular mt-1.5 truncate text-xl font-extrabold text-[var(--jk-wood-500)] sm:text-2xl">
              {summary.avgPrice > 0 ? formatCurrency(summary.avgPrice) : '-'}
            </p>
            <p className="jk-tabular mt-0.5 truncate text-xs text-[var(--jk-muted)]">
              {summary.bulananCount} bulanan, {summary.tahunanCount} tahunan
            </p>
          </div>
        </section>

        {/* Dual-Layer Filter Workspace */}
        <div className="jk-card space-y-4 p-4">
          <div className="border-b border-[var(--jk-cream-300)] pb-3">
            <div
              role="tablist"
              aria-label="Filter status ketersediaan kamar"
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {AVAIL_TABS.map((tab) => {
                const isActive = availFilter === tab.id;
                const count = summary[tab.countKey] ?? 0;
                return (
                  <button
                    key={tab.id || 'all'}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setAvailFilter(tab.id);
                      setPage(1);
                    }}
                    className={`relative inline-flex min-h-10 shrink-0 items-center gap-2 rounded-[10px] px-3.5 py-1.5 text-xs font-bold transition-colors ${
                      isActive
                        ? 'text-white'
                        : 'border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink-body)] hover:border-[var(--jk-sage-border)] hover:text-[var(--jk-ink)]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="admin-rooms-avail-tab"
                        transition={shouldReduceMotion ? { duration: 0 } : JK_MOTION.springSnappy}
                        className="absolute inset-0 rounded-[10px] bg-[var(--jk-sage-600)]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                    <span
                      className={`jk-tabular relative z-10 inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[var(--jk-cream-200)] text-[var(--jk-muted)]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1">
                <label htmlFor={`${idPrefix}-search`} className="sr-only">
                  Cari nomor kamar, nama kos, kecamatan, atau pemilik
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
                  placeholder="Cari unit kamar, nama kos, kecamatan, pemilik..."
                  className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] py-2 pl-10 pr-3.5 text-xs font-medium text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)] sm:text-sm"
                />
              </div>

              <select
                aria-label="Filter periode pembayaran"
                value={periodFilter}
                onChange={(e) => {
                  setPeriodFilter(e.target.value);
                  setPage(1);
                }}
                className="min-h-11 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-2 text-xs font-semibold text-[var(--jk-ink)]"
              >
                <option value="">Semua Periode</option>
                <option value="bulanan">Bulanan</option>
                <option value="tahunan">Tahunan</option>
              </select>

              <select
                aria-label="Filter tipe kos"
                value={kosTypeFilter}
                onChange={(e) => {
                  setKosTypeFilter(e.target.value);
                  setPage(1);
                }}
                className="min-h-11 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-2 text-xs font-semibold text-[var(--jk-ink)]"
              >
                <option value="">Semua Tipe Kos</option>
                <option value="putra">Putra</option>
                <option value="putri">Putri</option>
                <option value="campur">Campur</option>
              </select>

              <select
                aria-label="Urutkan daftar kamar"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                className="min-h-11 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-2 text-xs font-semibold text-[var(--jk-ink)]"
              >
                <option value="newest">Terbaru</option>
                <option value="price_asc">Tarif Termurah</option>
                <option value="price_desc">Tarif Termahal</option>
              </select>

              {hasFilters && (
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

            <div className="flex items-center justify-between gap-3 xl:justify-end">
              <span className="jk-tabular text-xs font-semibold text-[var(--jk-muted)]">
                Menampilkan {rooms.length} dari {total} kamar
              </span>

              <div
                role="group"
                aria-label="Mode tampilan daftar kamar"
                className="hidden items-center rounded-[10px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-0.5 md:inline-flex"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  aria-pressed={viewMode === 'table'}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-bold transition-colors ${
                    viewMode === 'table'
                      ? 'bg-[var(--jk-cream-50)] text-[var(--jk-ink)] shadow-xs'
                      : 'text-[var(--jk-muted)] hover:text-[var(--jk-ink)]'
                  }`}
                >
                  <FiList className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tabel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-pressed={viewMode === 'grid'}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-bold transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-[var(--jk-cream-50)] text-[var(--jk-ink)] shadow-xs'
                      : 'text-[var(--jk-muted)] hover:text-[var(--jk-ink)]'
                  }`}
                >
                  <FiGrid className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kartu</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Data Area */}
        <div className="jk-card overflow-hidden">
          {loading ? (
            <div role="status" className="space-y-3 p-6">
              <span className="sr-only">Memuat daftar kamar...</span>
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  aria-hidden="true"
                  className="h-16 animate-pulse rounded-[12px] bg-[var(--jk-cream-200)]"
                />
              ))}
            </div>
          ) : rooms.length === 0 ? (
            <div className="py-16 text-center">
              <FiLayers className="mx-auto mb-2 h-8 w-8 text-[var(--jk-sage-600)]" aria-hidden="true" />
              <p className="text-sm font-bold text-[var(--jk-ink)]">Tidak ada kamar ditemukan</p>
              <p className="mt-0.5 text-xs text-[var(--jk-muted)]">
                Coba ubah filter status, periode, atau kata kunci pencarian.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table Mode */}
              {viewMode === 'table' && (
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="jk-table-header">
                        <th className="px-4 py-3">Unit Kamar</th>
                        <th className="px-4 py-3">Properti Kos &amp; Pemilik</th>
                        <th className="px-4 py-3">Tarif &amp; Periode</th>
                        <th className="px-4 py-3">Status Unit</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--jk-cream-300)]">
                      {rooms.map((r) => (
                        <tr
                          key={r.id}
                          className={`hover:bg-[var(--jk-sage-50)] ${
                            r.owner_is_deleted ? 'bg-[var(--jk-cream-100)]/60 opacity-85' : ''
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <RoomThumb
                                src={r.primary_photo ? getPhotoUrl(r.primary_photo) : null}
                                alt={r.room_number || `Kamar #${r.id}`}
                              />
                              <div className="min-w-0">
                                <p className="font-bold text-[var(--jk-ink)]">
                                  {r.room_number || `Kamar #${r.id}`}
                                </p>
                                <p className="max-w-xs truncate text-[11px] text-[var(--jk-muted)]">
                                  {r.description || 'Tanpa keterangan tambahan'}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Link
                                to={`/kos/${r.kos_id}`}
                                target="_blank"
                                className="font-bold text-[var(--jk-sage-700)] underline-offset-4 hover:text-[var(--jk-ink)] hover:underline"
                              >
                                {r.kos_name}
                              </Link>
                              {r.kos_type && (
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                    TYPE_STYLES[r.kos_type] || TYPE_STYLES.campur
                                  }`}
                                >
                                  {r.kos_type}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-[var(--jk-muted)]">
                              {r.kos_district || 'Kota Jambi'}
                              {r.owner_name ? ` / ${r.owner_name}` : ''}
                            </p>
                            <div className="mt-1">{renderKosStatusNote(r)}</div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <p className="jk-tabular font-extrabold text-[var(--jk-wood-500)]">
                              {formatCurrency(r.price)}
                            </p>
                            <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] capitalize text-[var(--jk-muted)]">
                              <FiCalendar className="h-3 w-3" aria-hidden="true" />
                              <span>{r.pay_period}</span>
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            {renderAvailabilityBadge(r.is_available)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <Link
                              to={`/kos/${r.kos_id}`}
                              target="_blank"
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 text-xs font-bold text-[var(--jk-ink)] transition-colors hover:bg-[var(--jk-sage-50)]"
                            >
                              <span>Lihat Kos</span>
                              <FiExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Desktop Card Grid Mode */}
              {viewMode === 'grid' && (
                <div className="hidden grid-cols-2 gap-4 p-4 md:grid lg:grid-cols-3">
                  {rooms.map((r) => (
                    <article
                      key={r.id}
                      className={`flex flex-col overflow-hidden rounded-[16px] border transition-colors ${
                        r.owner_is_deleted
                          ? 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)]/70 opacity-85'
                          : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] hover:border-[var(--jk-sage-border)]'
                      }`}
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-[var(--jk-cream-300)] bg-[var(--jk-sage-100)]">
                        <RoomThumb
                          src={r.primary_photo ? getPhotoUrl(r.primary_photo) : null}
                          alt={r.room_number || `Kamar #${r.id}`}
                          variant="banner"
                        />
                        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
                          {renderAvailabilityBadge(r.is_available)}
                        </div>
                        {r.kos_type && (
                          <span
                            className={`absolute right-3 top-3 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase shadow-xs ${
                              TYPE_STYLES[r.kos_type] || TYPE_STYLES.campur
                            }`}
                          >
                            {r.kos_type}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                        <div className="space-y-3">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="truncate text-sm font-bold text-[var(--jk-ink)]">
                                {r.room_number || `Kamar #${r.id}`}
                              </h3>
                              <span className="shrink-0 rounded-full bg-[var(--jk-cream-200)] px-2 py-0.5 text-[10px] font-bold capitalize text-[var(--jk-ink-body)]">
                                {r.pay_period}
                              </span>
                            </div>
                            <Link
                              to={`/kos/${r.kos_id}`}
                              target="_blank"
                              className="mt-0.5 block truncate text-xs font-bold text-[var(--jk-sage-700)] hover:underline"
                            >
                              {r.kos_name}
                            </Link>
                          </div>

                          <div className="rounded-[12px] bg-[var(--jk-cream-100)] p-3">
                            <p className="jk-tabular text-base font-extrabold text-[var(--jk-wood-500)]">
                              {formatCurrency(r.price)}
                              <span className="ml-1 text-[11px] font-semibold text-[var(--jk-muted)]">
                                /{r.pay_period === 'tahunan' ? 'thn' : 'bln'}
                              </span>
                            </p>
                            {r.description && (
                              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[var(--jk-muted)]">
                                {r.description}
                              </p>
                            )}
                          </div>

                          <div className="space-y-1 text-xs text-[var(--jk-muted)]">
                            <p className="flex items-center gap-1.5 truncate">
                              <FiMapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="truncate">{r.kos_district || 'Kota Jambi'}</span>
                            </p>
                            {r.owner_name && (
                              <p className="flex items-center gap-1.5 truncate">
                                <FiUser className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span className="truncate">{r.owner_name}</span>
                              </p>
                            )}
                          </div>

                          {renderKosStatusNote(r)}
                        </div>

                        <div className="border-t border-[var(--jk-cream-300)] pt-3">
                          <Link
                            to={`/kos/${r.kos_id}`}
                            target="_blank"
                            className="jk-btn-outline inline-flex min-h-10 w-full items-center justify-center gap-1.5 text-xs"
                          >
                            <span>Lihat Detail Kos</span>
                            <FiExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {/* Mobile Vertical Cards */}
              <div className="divide-y divide-[var(--jk-cream-300)] md:hidden">
                {rooms.map((r) => (
                  <div key={r.id} className="space-y-3 p-4">
                    <div className="flex items-start gap-3">
                      <RoomThumb
                        src={r.primary_photo ? getPhotoUrl(r.primary_photo) : null}
                        alt={r.room_number || `Kamar #${r.id}`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-sm font-bold text-[var(--jk-ink)]">
                            {r.room_number || `Kamar #${r.id}`}
                          </p>
                          {renderAvailabilityBadge(r.is_available)}
                        </div>
                        <p className="truncate text-xs font-semibold text-[var(--jk-sage-700)]">
                          {r.kos_name}
                        </p>
                        <p className="truncate text-[11px] text-[var(--jk-muted)]">
                          {r.kos_district || 'Kota Jambi'}
                          {r.owner_name ? ` / ${r.owner_name}` : ''}
                        </p>
                      </div>
                    </div>

                    {r.description && (
                      <p className="line-clamp-2 text-xs text-[var(--jk-ink-body)]">
                        {r.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="jk-tabular font-extrabold text-[var(--jk-wood-500)]">
                        {formatCurrency(r.price)} / {r.pay_period}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {r.kos_type && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              TYPE_STYLES[r.kos_type] || TYPE_STYLES.campur
                            }`}
                          >
                            {r.kos_type}
                          </span>
                        )}
                        {renderKosStatusNote(r)}
                      </div>
                    </div>

                    <Link
                      to={`/kos/${r.kos_id}`}
                      target="_blank"
                      className="jk-btn-outline inline-flex min-h-10 w-full items-center justify-center gap-1.5 text-xs"
                    >
                      <span>Lihat Kos</span>
                      <FiExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                ))}
              </div>
            </>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[var(--jk-cream-300)] px-4 py-3.5 text-xs">
              <span className="jk-tabular font-medium text-[var(--jk-muted)]">
                Halaman {page} dari {totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="jk-btn-outline min-h-10 px-3 py-1.5 text-xs"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="jk-btn-outline min-h-10 px-3 py-1.5 text-xs"
                >
                  Selanjutnya
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
