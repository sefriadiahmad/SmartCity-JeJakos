import { useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  FiX,
  FiBookOpen,
  FiList,
  FiMap,
  FiSearch,
  FiSliders,
  FiAlertTriangle,
} from 'react-icons/fi';
import api from '../../services/api';
import KosCard from '../../components/kos/KosCard';
import KosMap from '../../components/kos/KosMap';
import NavbarKosSearchPanel from '../../components/kos/NavbarKosSearchPanel';
import { CAMPUS_PRESETS, DEFAULT_FACILITIES } from '../../components/kos/kosSearchConstants';
import { gsap, useGSAP, ScrollTrigger, Flip, JK_MOTION, MM_QUERIES } from '../../lib/gsap';

const DESKTOP_VIEW_MODES = [
  { id: 'both', label: 'Split Peta' },
  { id: 'list', label: 'Daftar Saja' },
  { id: 'map', label: 'Peta Penuh' },
];

export default function SearchResultsPage() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const shouldReduceMotion = useReducedMotion();
  const isInDashboard = location.pathname.startsWith('/dashboard');

  const [kosList, setKosList] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedKos, setSelectedKos] = useState(null);
  const [viewMode, setViewMode] = useState('both'); // 'both' | 'list' | 'map'
  const [mobileTab, setMobileTab] = useState('list'); // 'list' | 'map'
  const [dashboardSearchOpen, setDashboardSearchOpen] = useState(false);
  const [dashboardSearchSession, setDashboardSearchSession] = useState(0);
  const [availableFacilities, setAvailableFacilities] = useState(DEFAULT_FACILITIES);

  const desktopListRef = useRef(null);
  const flipStateRef = useRef(null);
  const dashTriggerRef = useRef(null);

  const currentSort = searchParams.get('sort') || '';
  const currentCampus = searchParams.get('campus') || '';
  const currentQ = searchParams.get('q') || searchParams.get('search') || '';
  const currentDistrict = searchParams.get('district') || '';
  const currentType = searchParams.get('type') || '';
  const currentMaxPrice = searchParams.get('max_price') || '';
  const currentMinPrice = searchParams.get('min_price') || '';
  const currentPayPeriod = searchParams.get('pay_period') || '';

  const currentFacilityIds = useMemo(() => {
    const raw = searchParams.get('facility_ids');
    if (!raw) return [];
    return raw
      .split(',')
      .map((id) => parseInt(id, 10))
      .filter(Boolean);
  }, [searchParams]);

  const facilityMap = useMemo(() => {
    const map = new Map();
    for (const f of availableFacilities) {
      map.set(f.id, f.name);
    }
    return map;
  }, [availableFacilities]);

  // Load facilities once for readable active filter chips & dashboard panel
  useEffect(() => {
    let active = true;
    api
      .get('/kos/facilities')
      .then((res) => {
        if (active && res.data?.facilities?.length) {
          setAvailableFacilities(res.data.facilities);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Load kos results whenever searchParams change
  useEffect(() => {
    let active = true;
    async function loadResults() {
      setLoading(true);
      setError('');
      try {
        const queryString = searchParams.toString();
        const endpoint = queryString ? `/kos?${queryString}` : '/kos';
        const res = await api.get(endpoint);
        if (active) {
          setKosList(res.data?.data || []);
          setTotal(res.data?.total || 0);
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.error || 'Gagal memuat hasil pencarian kos.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadResults();
    return () => {
      active = false;
    };
  }, [searchParams]);

  // Dashboard fallback search overlay Escape handling
  useEffect(() => {
    if (!dashboardSearchOpen) return undefined;
    const returnEl = dashTriggerRef.current;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setDashboardSearchOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      returnEl?.focus();
    };
  }, [dashboardSearchOpen]);

  // GSAP Flip layout transition when switching between Split Peta and Daftar Saja
  const handleViewModeChange = (nextMode) => {
    if (nextMode === viewMode) return;
    if (!shouldReduceMotion && desktopListRef.current && nextMode !== 'map' && viewMode !== 'map') {
      const items = desktopListRef.current.querySelectorAll('[data-flip-id]');
      if (items.length > 0) {
        flipStateRef.current = Flip.getState(items);
      }
    }
    setViewMode(nextMode);
  };

  useLayoutEffect(() => {
    if (!flipStateRef.current || shouldReduceMotion) {
      flipStateRef.current = null;
      return;
    }
    const state = flipStateRef.current;
    flipStateRef.current = null;

    Flip.from(state, {
      duration: 0.4,
      ease: 'power2.inOut',
      scale: true,
      prune: true,
      clearProps: 'transform',
    });
    ScrollTrigger.refresh();
  }, [viewMode, shouldReduceMotion]);

  // ScrollTrigger.batch reveal when fresh search results arrive
  useGSAP(
    () => {
      if (loading || kosList.length === 0 || !desktopListRef.current) return;

      const mm = gsap.matchMedia();
      mm.add(MM_QUERIES, (context) => {
        const { reduceMotion } = context.conditions;
        const cards = gsap.utils.toArray('.jk-search-item', desktopListRef.current);
        if (cards.length === 0) return;

        if (reduceMotion) {
          gsap.set(cards, { autoAlpha: 1, y: 0, clearProps: 'transform,opacity,visibility' });
          return;
        }

        gsap.set(cards, { autoAlpha: 0, y: 14 });
        ScrollTrigger.batch(cards, {
          interval: 0.06,
          batchMax: 6,
          start: 'top 95%',
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, {
              autoAlpha: 1,
              y: 0,
              duration: 0.4,
              stagger: 0.04,
              ease: 'power3.out',
              clearProps: 'transform',
              overwrite: true,
            }),
        });
        ScrollTrigger.refresh();
      });

      return () => mm.revert();
    },
    { scope: desktopListRef, dependencies: [loading, kosList] }
  );

  const mutateParams = (updater) => {
    const next = new URLSearchParams(searchParams);
    updater(next);
    setSearchParams(next);
  };

  const handleSortChange = (newSort) => {
    mutateParams((next) => {
      if (newSort) next.set('sort', newSort);
      else next.delete('sort');
    });
  };

  const handleClearSingleParam = (key) => {
    mutateParams((next) => {
      next.delete(key);
      if (key === 'q') next.delete('search');
      if (key === 'campus') {
        next.delete('lat');
        next.delete('lng');
        if (next.get('sort') === 'nearest') {
          next.delete('sort');
        }
      }
    });
  };

  const handleRemoveFacility = (facId) => {
    mutateParams((next) => {
      const remaining = currentFacilityIds.filter((id) => id !== facId);
      if (remaining.length > 0) {
        next.set('facility_ids', remaining.join(','));
      } else {
        next.delete('facility_ids');
      }
    });
  };

  const handleClearAll = () => {
    setSearchParams(new URLSearchParams());
    setDashboardSearchOpen(false);
  };

  const handleApplyDashboardSearch = (draft) => {
    mutateParams((next) => {
      next.delete('search');
      if (draft.keyword) next.set('q', draft.keyword);
      else next.delete('q');

      if (draft.district) next.set('district', draft.district);
      else next.delete('district');

      if (draft.type) next.set('type', draft.type);
      else next.delete('type');

      if (draft.minPrice) next.set('min_price', draft.minPrice);
      else next.delete('min_price');

      if (draft.maxPrice) next.set('max_price', draft.maxPrice);
      else next.delete('max_price');

      if (draft.payPeriod) next.set('pay_period', draft.payPeriod);
      else next.delete('pay_period');

      if (draft.facilityIds.length > 0) {
        next.set('facility_ids', draft.facilityIds.join(','));
      } else {
        next.delete('facility_ids');
      }

      const matchedCampus = CAMPUS_PRESETS.find((c) => c.label === draft.campus);
      if (matchedCampus && matchedCampus.lat !== null && matchedCampus.lng !== null) {
        next.set('campus', matchedCampus.label);
        next.set('lat', String(matchedCampus.lat));
        next.set('lng', String(matchedCampus.lng));
        next.set('sort', 'nearest');
      } else {
        next.delete('campus');
        next.delete('lat');
        next.delete('lng');
        if (next.get('sort') === 'nearest') {
          next.delete('sort');
        }
      }
    });
    setDashboardSearchOpen(false);
  };

  const openSearchOverlay = () => {
    if (isInDashboard) {
      setDashboardSearchSession((s) => s + 1);
      setDashboardSearchOpen(true);
    } else {
      window.dispatchEvent(new CustomEvent('open-navbar-kos-search'));
    }
  };

  const activeFilterCount =
    (currentQ ? 1 : 0) +
    (currentDistrict ? 1 : 0) +
    (currentType ? 1 : 0) +
    (currentMinPrice ? 1 : 0) +
    (currentMaxPrice ? 1 : 0) +
    (currentPayPeriod ? 1 : 0) +
    (currentCampus ? 1 : 0) +
    currentFacilityIds.length;

  const hasActiveFilters = activeFilterCount > 0;

  return (
    <div className="flex-1 bg-[var(--jk-cream-50)] pb-12">
      {/* Subtle cream backdrop behind floating Navbar on public /kos so scrolled cards never peek above or beside Navbar */}
      {!isInDashboard && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 z-20 hidden h-[82px] bg-[var(--jk-cream-50)]/94 backdrop-blur-md lg:block"
        />
      )}

      {/* Main Discovery Workspace */}
      <div className="mx-auto max-w-[1380px] space-y-4 px-4 pt-3 sm:px-6 sm:pt-4 lg:px-8">
        {/* Clean, Low-Profile Results Header & View Controls (Search lives inside Navbar) */}
        <div className="space-y-3 border-b border-[var(--jk-cream-300)] pb-3.5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <h1 className="jk-display text-[clamp(1.35rem,1.6vw+0.8rem,1.85rem)] font-semibold leading-tight text-[var(--jk-ink)]">
                  Hasil Pencarian Kos
                </h1>
                <span className="text-xs font-medium text-[var(--jk-muted)] sm:text-sm">
                  <strong className="jk-tabular font-bold text-[var(--jk-wood-500)]">{total}</strong>{' '}
                  hunian ditemukan
                  {currentCampus ? ` dekat ${currentCampus}` : ''}
                  {currentDistrict ? ` di Kec. ${currentDistrict}` : ''}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-end">
              {/* Dashboard fallback trigger (DashboardLayout has no public Navbar) */}
              {isInDashboard && (
                <button
                  ref={dashTriggerRef}
                  type="button"
                  onClick={openSearchOverlay}
                  className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] px-3.5 text-xs font-bold text-[var(--jk-ink)] hover:bg-[var(--jk-sage-200)]"
                >
                  <FiSliders className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cari &amp; Filter</span>
                  {activeFilterCount > 0 && (
                    <span className="jk-tabular inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--jk-wood-500)] px-1 text-[11px] font-bold text-white">
                      {activeFilterCount}
                    </span>
                  )}
                </button>
              )}

              {/* Sort dropdown */}
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="search-sort-select"
                  className="text-xs font-semibold text-[var(--jk-muted)]"
                >
                  Urutkan:
                </label>
                <select
                  id="search-sort-select"
                  value={currentSort}
                  onChange={(e) => handleSortChange(e.target.value)}
                  className="min-h-10 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3 py-1.5 text-xs font-bold text-[var(--jk-ink)]"
                >
                  <option value="">Terbaru</option>
                  <option value="price_asc">Harga Terendah</option>
                  <option value="price_desc">Harga Tertinggi</option>
                  <option value="rating_desc">Rating Tertinggi</option>
                  {(searchParams.get('lat') || searchParams.get('campus')) && (
                    <option value="nearest">Jarak Terdekat</option>
                  )}
                </select>
              </div>

              {/* Desktop view mode toggle with Motion shared pill */}
              <div
                role="group"
                aria-label="Mode tampilan hasil"
                className="hidden items-center rounded-[11px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-1 text-xs font-bold lg:inline-flex"
              >
                {DESKTOP_VIEW_MODES.map((mode) => {
                  const active = viewMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleViewModeChange(mode.id)}
                      className={`relative min-h-8 rounded-[8px] px-3 py-1 transition-colors ${
                        active
                          ? 'text-[var(--jk-ink)]'
                          : 'text-[var(--jk-sage-700)] hover:text-[var(--jk-ink)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="search-desktop-view-pill"
                          transition={shouldReduceMotion ? { duration: 0 } : JK_MOTION.springSnappy}
                          className="absolute inset-0 rounded-[8px] bg-[var(--jk-cream-50)] shadow-xs"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{mode.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Active filter pills (only rendered when filters are active) */}
          {hasActiveFilters && (
            <div
              aria-label="Filter yang sedang aktif"
              className="flex flex-wrap items-center gap-1.5 text-xs"
            >
              <span className="mr-0.5 font-bold text-[var(--jk-muted)]">Aktif:</span>

              {currentQ && (
                <span className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] pl-3 pr-1 font-semibold text-[var(--jk-ink)]">
                  <span>&quot;{currentQ}&quot;</span>
                  <button
                    type="button"
                    onClick={() => handleClearSingleParam('q')}
                    aria-label="Hapus filter kata kunci"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-[var(--jk-sage-200)] hover:text-[var(--jk-danger-text)]"
                  >
                    <FiX className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </span>
              )}

              {currentCampus && (
                <span className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--jk-wood-500)]/50 bg-[var(--jk-cream-100)] pl-2.5 pr-1 font-semibold text-[var(--jk-ink)]">
                  <FiBookOpen className="h-3.5 w-3.5 text-[var(--jk-wood-500)]" aria-hidden="true" />
                  <span>{currentCampus}</span>
                  <button
                    type="button"
                    onClick={() => handleClearSingleParam('campus')}
                    aria-label="Hapus filter kampus"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-[var(--jk-cream-200)] hover:text-[var(--jk-danger-text)]"
                  >
                    <FiX className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </span>
              )}

              {currentDistrict && (
                <span className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] pl-3 pr-1 font-semibold text-[var(--jk-ink)]">
                  <span>Kec. {currentDistrict}</span>
                  <button
                    type="button"
                    onClick={() => handleClearSingleParam('district')}
                    aria-label="Hapus filter kecamatan"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-[var(--jk-sage-200)] hover:text-[var(--jk-danger-text)]"
                  >
                    <FiX className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </span>
              )}

              {currentType && (
                <span className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] pl-3 pr-1 font-semibold capitalize text-[var(--jk-ink)]">
                  <span>Kos {currentType}</span>
                  <button
                    type="button"
                    onClick={() => handleClearSingleParam('type')}
                    aria-label="Hapus filter tipe"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-[var(--jk-sage-200)] hover:text-[var(--jk-danger-text)]"
                  >
                    <FiX className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </span>
              )}

              {currentMinPrice && (
                <span className="jk-tabular inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] pl-3 pr-1 font-semibold text-[var(--jk-ink)]">
                  <span>Min Rp {parseInt(currentMinPrice, 10).toLocaleString('id-ID')}</span>
                  <button
                    type="button"
                    onClick={() => handleClearSingleParam('min_price')}
                    aria-label="Hapus filter harga minimum"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-[var(--jk-sage-200)] hover:text-[var(--jk-danger-text)]"
                  >
                    <FiX className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </span>
              )}

              {currentMaxPrice && (
                <span className="jk-tabular inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] pl-3 pr-1 font-semibold text-[var(--jk-ink)]">
                  <span>Maks Rp {parseInt(currentMaxPrice, 10).toLocaleString('id-ID')}</span>
                  <button
                    type="button"
                    onClick={() => handleClearSingleParam('max_price')}
                    aria-label="Hapus filter harga maksimum"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-[var(--jk-sage-200)] hover:text-[var(--jk-danger-text)]"
                  >
                    <FiX className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </span>
              )}

              {currentPayPeriod && (
                <span className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] pl-3 pr-1 font-semibold capitalize text-[var(--jk-ink)]">
                  <span>Sewa {currentPayPeriod}</span>
                  <button
                    type="button"
                    onClick={() => handleClearSingleParam('pay_period')}
                    aria-label="Hapus filter periode bayar"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-[var(--jk-sage-200)] hover:text-[var(--jk-danger-text)]"
                  >
                    <FiX className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </span>
              )}

              {currentFacilityIds.map((facId) => {
                const facName = facilityMap.get(facId) || `Fasilitas #${facId}`;
                return (
                  <span
                    key={facId}
                    className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] pl-3 pr-1 font-semibold text-[var(--jk-ink)]"
                  >
                    <span>{facName}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveFacility(facId)}
                      aria-label={`Hapus filter ${facName}`}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-[var(--jk-sage-200)] hover:text-[var(--jk-danger-text)]"
                    >
                      <FiX className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </span>
                );
              })}

              <button
                type="button"
                onClick={handleClearAll}
                className="min-h-8 rounded-[8px] px-2 text-xs font-bold text-[var(--jk-danger-text)] underline-offset-4 hover:underline"
              >
                Hapus Semua
              </button>
            </div>
          )}

          {/* Mobile & Tablet segmented toggle (< lg) */}
          <div
            role="group"
            aria-label="Pilih daftar atau peta"
            className="grid grid-cols-2 rounded-[11px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-1 text-xs font-bold lg:hidden"
          >
            {[
              { id: 'list', label: `Daftar Kos (${kosList.length})`, Icon: FiList },
              { id: 'map', label: 'Peta Interaktif', Icon: FiMap },
            ].map(({ id, label, Icon }) => {
              const active = mobileTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMobileTab(id)}
                  className={`relative flex min-h-10 items-center justify-center gap-1.5 rounded-[8px] transition-colors ${
                    active ? 'text-[var(--jk-ink)]' : 'text-[var(--jk-sage-700)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="search-mobile-tab-pill"
                      transition={shouldReduceMotion ? { duration: 0 } : JK_MOTION.springSnappy}
                      className="absolute inset-0 rounded-[8px] bg-[var(--jk-cream-50)] shadow-xs"
                      aria-hidden="true"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Error banner */}
        {error && (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-[14px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-4 text-sm font-medium text-[var(--jk-danger-text)]"
          >
            <FiAlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Results content */}
        {loading ? (
          <div
            role="status"
            aria-label="Memuat hasil pencarian kos"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            <span className="sr-only">Memuat hasil pencarian kos...</span>
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div
                key={item}
                aria-hidden="true"
                className="h-[340px] animate-pulse rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-200)]"
              />
            ))}
          </div>
        ) : kosList.length === 0 ? (
          <div
            role="status"
            className="space-y-3 rounded-[18px] border border-dashed border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] p-10 text-center sm:p-14"
          >
            <FiSearch className="mx-auto h-9 w-9 text-[var(--jk-sage-600)]" aria-hidden="true" />
            <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)]">
              Tidak ada kos yang sesuai kriteria
            </h2>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-[var(--jk-muted)]">
              Coba longgarkan batas harga, hapus sebagian filter fasilitas, atau ubah kriteria pencarian Anda.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={openSearchOverlay}
                className="jk-btn-outline text-sm"
              >
                Ubah Pencarian
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="jk-btn-primary text-sm"
              >
                Lihat Semua Kos
              </button>
            </div>
          </div>
        ) : (
          <div ref={desktopListRef}>
            {/* Desktop layouts (>= 1024px) */}
            {viewMode === 'both' ? (
              /* 46% Map LEFT (sticky) : 54% Editorial Kos List RIGHT */
              <div className="hidden items-start gap-6 lg:grid lg:grid-cols-[minmax(0,46fr)_minmax(0,54fr)]">
                {/* LEFT COLUMN: Sticky Interactive Warm Map (46%) */}
                <div
                  className={`min-w-0 ${
                    isInDashboard ? 'sticky top-6' : 'sticky top-[92px]'
                  }`}
                >
                  <KosMap
                    kosList={kosList}
                    selectedKos={selectedKos}
                    onKosSelect={(k) => setSelectedKos(k)}
                    className={
                      isInDashboard
                        ? 'h-[calc(100dvh-110px)] min-h-[500px]'
                        : 'h-[calc(100dvh-196px)] min-h-[500px]'
                    }
                  />
                </div>

                {/* RIGHT COLUMN: Editorial Kos Cards (54%) */}
                <div className="min-w-0 space-y-4">
                  {kosList.map((kos, idx) => (
                    <div key={kos.id} className="jk-search-item">
                      <KosCard
                        kos={kos}
                        variant="editorial"
                        priority={idx === 0}
                        onHover={(k) => setSelectedKos(k)}
                        onLeave={() => setSelectedKos(null)}
                        className={
                          selectedKos?.id === kos.id
                            ? 'border-[var(--jk-wood-500)] ring-2 ring-[var(--jk-wood-500)]/45'
                            : ''
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
            ) : viewMode === 'list' ? (
              <div className="hidden grid-cols-1 gap-5 sm:grid-cols-2 lg:grid lg:grid-cols-3">
                {kosList.map((kos, idx) => (
                  <div key={kos.id} className="jk-search-item h-full">
                    <KosCard kos={kos} priority={idx < 3} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="hidden lg:block">
                <KosMap
                  kosList={kosList}
                  selectedKos={selectedKos}
                  onKosSelect={(k) => setSelectedKos(k)}
                  className="h-[calc(100dvh-186px)] min-h-[520px]"
                />
              </div>
            )}

            {/* Mobile & Tablet layout (<= 1023px) */}
            <div className="block lg:hidden">
              {mobileTab === 'list' ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {kosList.map((kos, idx) => (
                    <KosCard key={kos.id} kos={kos} priority={idx === 0} />
                  ))}
                </div>
              ) : (
                <div className="h-[72dvh] min-h-[420px]">
                  <KosMap
                    kosList={kosList}
                    selectedKos={selectedKos}
                    onKosSelect={(k) => setSelectedKos(k)}
                    className="h-full"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Dashboard-only floating search panel (public /kos uses Navbar floating menu) */}
      <AnimatePresence>
        {isInDashboard && dashboardSearchOpen && (
          <motion.div
            key="dashboard-search-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : JK_MOTION.durationFast }}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setDashboardSearchOpen(false);
              }
            }}
            className="fixed inset-0 z-[60] flex items-start justify-center bg-[#1F2D1A]/45 p-4 pt-16 backdrop-blur-[2px]"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="navbar-kos-search-title"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.985 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { duration: 0.22, ease: JK_MOTION.easeStandard }
              }
              className="w-full max-w-[1000px] overflow-hidden rounded-[20px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] text-[var(--jk-ink)] shadow-[0_28px_64px_-20px_rgba(31,45,26,0.38)]"
            >
              <NavbarKosSearchPanel
                key={dashboardSearchSession}
                initialState={{
                  keyword: currentQ,
                  district: currentDistrict,
                  type: currentType,
                  campus: currentCampus || 'Semua Lokasi',
                  minPrice: currentMinPrice,
                  maxPrice: currentMaxPrice,
                  payPeriod: currentPayPeriod,
                  facilityIds: currentFacilityIds,
                }}
                availableFacilities={availableFacilities}
                onApply={handleApplyDashboardSearch}
                onResetAll={handleClearAll}
                onClose={() => setDashboardSearchOpen(false)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
