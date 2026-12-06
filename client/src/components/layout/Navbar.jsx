import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { FiMenu, FiSearch, FiX } from 'react-icons/fi';
import useAuth from '../../hooks/useAuth';
import api from '../../services/api';
import { JK_MOTION } from '../../lib/gsap';
import NavbarKosSearchPanel from '../kos/NavbarKosSearchPanel';
import { CAMPUS_PRESETS, DEFAULT_FACILITIES } from '../kos/kosSearchConstants';

const navItems = [
  { label: 'Beranda', to: '/' },
  { label: 'Cari Kos', to: '/kos' },
];

export default function Navbar() {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchSession, setSearchSession] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [availableFacilities, setAvailableFacilities] = useState(DEFAULT_FACILITIES);

  const toggleBtnRef = useRef(null);
  const searchBtnRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();

  const isHome = location.pathname === '/';
  const isKosSearchRoute = location.pathname === '/kos';
  // Seamless transparent mode at top of hero; 50% translucent floating bar when scrolled or on inner pages
  const isHeroTransparent = isHome && !scrolled && !mobileOpen;

  const currentQ = searchParams.get('q') || searchParams.get('search') || '';
  const currentDistrict = searchParams.get('district') || '';
  const currentType = searchParams.get('type') || '';
  const currentCampus = searchParams.get('campus') || '';
  const currentMinPrice = searchParams.get('min_price') || '';
  const currentMaxPrice = searchParams.get('max_price') || '';
  const currentPayPeriod = searchParams.get('pay_period') || '';

  const currentFacilityIds = useMemo(() => {
    const raw = searchParams.get('facility_ids');
    if (!raw) return [];
    return raw
      .split(',')
      .map((id) => parseInt(id, 10))
      .filter(Boolean);
  }, [searchParams]);

  const activeFilterCount =
    (currentQ ? 1 : 0) +
    (currentDistrict ? 1 : 0) +
    (currentType ? 1 : 0) +
    (currentCampus ? 1 : 0) +
    (currentMinPrice ? 1 : 0) +
    (currentMaxPrice ? 1 : 0) +
    (currentPayPeriod ? 1 : 0) +
    currentFacilityIds.length;

  const isSearchPanelVisible = isKosSearchRoute && searchOpen;

  const dashboardHome =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user?.role === 'pemilik'
        ? '/dashboard/ringkasan'
        : '/dashboard/ringkasan-pencari';

  const isActive = (to) => {
    const [pathname, search] = to.split('?');
    return location.pathname === pathname && (!search || location.search === `?${search}`);
  };

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 28);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Load facilities list only when on /kos route
  useEffect(() => {
    if (!isKosSearchRoute) return undefined;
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
  }, [isKosSearchRoute]);

  // Allow SearchResultsPage to open the floating search menu programmatically
  useEffect(() => {
    if (!isKosSearchRoute) return undefined;
    const handleExternalOpen = () => {
      setMobileOpen(false);
      setSearchSession((s) => s + 1);
      setSearchOpen(true);
    };
    window.addEventListener('open-navbar-kos-search', handleExternalOpen);
    return () => window.removeEventListener('open-navbar-kos-search', handleExternalOpen);
  }, [isKosSearchRoute]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const returnEl = toggleBtnRef.current;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileOpen(false);
        returnEl?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  // Floating search panel Escape dismiss, focus return, and Chatbot FAB suppression
  useEffect(() => {
    if (!isSearchPanelVisible) return undefined;

    const returnEl = searchBtnRef.current;
    window.dispatchEvent(new CustomEvent('jejakos-fab-visibility', { detail: { hidden: true } }));

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setSearchOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      window.dispatchEvent(
        new CustomEvent('jejakos-fab-visibility', { detail: { hidden: false } })
      );
      returnEl?.focus();
    };
  }, [isSearchPanelVisible]);

  const closeAllMenus = () => {
    setMobileOpen(false);
    setSearchOpen(false);
  };

  const handleToggleSearch = () => {
    setMobileOpen(false);
    setSearchOpen((open) => {
      if (!open) {
        setSearchSession((s) => s + 1);
      }
      return !open;
    });
  };

  const handleApplySearch = (draft) => {
    const next = new URLSearchParams(searchParams);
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

    setSearchParams(next);
    setSearchOpen(false);
  };

  const handleResetSearch = () => {
    setSearchParams(new URLSearchParams());
    setSearchOpen(false);
  };

  const primarySearchLabel = currentQ
    ? `"${currentQ}"`
    : currentCampus
      ? currentCampus
      : 'Cari kos di Jambi...';

  const secondarySearchLabel = currentDistrict
    ? `Kec. ${currentDistrict}`
    : currentType
      ? `Kos ${currentType.charAt(0).toUpperCase()}${currentType.slice(1)}`
      : currentMaxPrice
        ? `Maks. Rp ${Math.round(Number(currentMaxPrice) / 1000)}rb`
        : 'Semua area & filter';

  return (
    <>
      {/* Soft click-away backdrop behind floating search menu */}
      <AnimatePresence>
        {isSearchPanelVisible && (
          <motion.div
            key="navbar-search-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : JK_MOTION.durationFast }}
            onClick={() => setSearchOpen(false)}
            aria-hidden="true"
            className="fixed inset-0 z-40 bg-[#1F2D1A]/32 backdrop-blur-[2px]"
          />
        )}
      </AnimatePresence>

      <header className="pointer-events-none fixed inset-x-0 top-0 z-50 px-3 pt-2.5 sm:px-6 sm:pt-3 lg:px-8">
        <div
          className={`pointer-events-auto mx-auto flex items-center justify-between gap-2 transition-all duration-300 sm:gap-4 ${
            isKosSearchRoute ? 'max-w-[1380px]' : 'max-w-[1200px]'
          } ${
            isHeroTransparent
              ? 'h-16 rounded-none border border-transparent bg-transparent px-1 shadow-none sm:h-[4.5rem] sm:px-2'
              : isKosSearchRoute
                ? 'h-15 rounded-[16px] border border-[#2E2218]/14 bg-[#FBF7F0]/82 px-3 shadow-[0_10px_30px_-14px_rgba(46,34,24,0.22)] backdrop-blur-md sm:h-16 sm:px-5'
                : 'h-15 rounded-[16px] border border-[#2E2218]/12 bg-[#FBF7F0]/50 px-4 shadow-[0_10px_30px_-14px_rgba(46,34,24,0.22)] backdrop-blur-md sm:h-16 sm:px-5'
          }`}
        >
          {/* Left group: Brand + (on /kos only) Compact Search Trigger right beside JeJakos */}
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-initial sm:gap-4">
            <Link
              to="/"
              onClick={closeAllMenus}
              className={`flex min-h-11 shrink-0 items-center gap-2 rounded-[10px] pr-1 sm:gap-2.5 sm:pr-2 ${
                isHeroTransparent ? 'focus-visible:outline-[#FBF7F0]' : ''
              }`}
            >
              {!isHeroTransparent && (
                <img
                  src="/logo_jejakos.png"
                  alt=""
                  width={32}
                  height={32}
                  className="h-7 w-7 rounded-[8px] object-contain sm:h-8 sm:w-8"
                />
              )}
              <span
                className={`jk-display text-lg font-semibold tracking-tight transition-colors duration-300 sm:text-xl ${
                  isHeroTransparent ? 'text-[#FBF7F0]' : 'text-[var(--jk-ink)]'
                }`}
              >
                JeJakos
              </span>
            </Link>

            {isKosSearchRoute && (
              <button
                ref={searchBtnRef}
                type="button"
                onClick={handleToggleSearch}
                aria-haspopup="dialog"
                aria-expanded={isSearchPanelVisible}
                aria-controls="navbar-kos-search-panel"
                aria-label="Buka menu pencarian lengkap kos"
                className={`group flex min-h-10 min-w-0 flex-1 items-center justify-between gap-2 rounded-full border pl-3 pr-1 text-left transition-all sm:min-h-11 sm:flex-initial sm:gap-2.5 sm:pl-4 sm:pr-1.5 ${
                  isSearchPanelVisible
                    ? 'border-[var(--jk-wood-500)] bg-[var(--jk-cream-50)] ring-2 ring-[var(--jk-wood-500)]/20'
                    : 'border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)]/95 shadow-[0_6px_18px_-12px_rgba(46,34,24,0.28)] hover:border-[var(--jk-sage-border)] hover:bg-[var(--jk-cream-50)]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                  <span className="max-w-[120px] truncate text-xs font-bold text-[var(--jk-ink)] sm:max-w-[190px] lg:max-w-[225px]">
                    {primarySearchLabel}
                  </span>
                  <span
                    aria-hidden="true"
                    className="hidden h-4 w-px shrink-0 bg-[var(--jk-cream-300)] lg:block"
                  />
                  <span className="hidden max-w-[165px] truncate text-xs font-semibold text-[var(--jk-muted)] lg:inline">
                    {secondarySearchLabel}
                  </span>
                </span>

                <span className="flex shrink-0 items-center gap-1.5">
                  {activeFilterCount > 0 && (
                    <span className="jk-tabular inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--jk-sage-700)] px-1.5 text-[11px] font-bold text-white">
                      {activeFilterCount}
                    </span>
                  )}
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--jk-wood-500)] text-white transition-colors group-hover:bg-[var(--jk-wood-600)]"
                  >
                    {isSearchPanelVisible ? (
                      <FiX className="h-3.5 w-3.5" />
                    ) : (
                      <FiSearch className="h-3.5 w-3.5" />
                    )}
                  </span>
                </span>
              </button>
            )}
          </div>

          {/* Desktop navigation: minimal nav text + login/register */}
          <nav aria-label="Navigasi utama" className="hidden shrink-0 items-center gap-2 text-sm sm:flex">
            <div className="flex items-center gap-1">
              {navItems.map(({ label, to }) => {
                const active = isActive(to);
                return (
                  <Link
                    key={to}
                    to={to}
                    onClick={closeAllMenus}
                    aria-current={active ? 'page' : undefined}
                    className={`relative inline-flex min-h-11 items-center rounded-[10px] px-3 py-2 font-semibold transition-colors lg:px-3.5 ${
                      isHeroTransparent
                        ? active
                          ? 'text-[#FBF7F0] focus-visible:outline-[#FBF7F0]'
                          : 'text-[#FBF7F0]/80 hover:text-[#FBF7F0] focus-visible:outline-[#FBF7F0]'
                        : active
                          ? 'text-[var(--jk-ink)]'
                          : 'text-[var(--jk-ink)]/92 hover:bg-[#FBF7F0]/70 hover:text-[var(--jk-ink)]'
                    }`}
                  >
                    <span>{label}</span>
                    {active && (
                      <motion.span
                        layoutId="public-nav-active"
                        transition={shouldReduceMotion ? { duration: 0 } : JK_MOTION.springSnappy}
                        className={`absolute inset-x-3 bottom-1.5 h-[2px] rounded-full lg:inset-x-3.5 ${
                          isHeroTransparent ? 'bg-[#E5D2BC]' : 'bg-[var(--jk-wood-500)]'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </Link>
                );
              })}
            </div>

            <span
              aria-hidden="true"
              className={`mx-1.5 h-4 w-px transition-colors lg:mx-2 ${
                isHeroTransparent ? 'bg-[#FBF7F0]/30' : 'bg-[#2E2218]/20'
              }`}
            />

            {isAuthenticated ? (
              <Link
                to={dashboardHome}
                onClick={closeAllMenus}
                className={`inline-flex min-h-10 items-center justify-center rounded-[10px] px-4 py-2 text-sm font-bold transition-colors ${
                  isHeroTransparent
                    ? 'bg-[#FBF7F0] text-[var(--jk-ink)] hover:bg-[#EAE0CE] focus-visible:outline-[#FBF7F0]'
                    : 'bg-[var(--jk-sage-600)] text-white hover:bg-[var(--jk-sage-700)]'
                }`}
              >
                Dashboard
              </Link>
            ) : (
              <div className="flex items-center gap-1.5 lg:gap-2">
                <Link
                  to="/login"
                  onClick={closeAllMenus}
                  className={`inline-flex min-h-10 items-center rounded-[10px] px-3 py-2 text-sm font-semibold transition-colors lg:px-3.5 ${
                    isHeroTransparent
                      ? 'text-[#FBF7F0] hover:bg-[#FBF7F0]/14 focus-visible:outline-[#FBF7F0]'
                      : 'text-[var(--jk-ink)] hover:bg-[#FBF7F0]/70'
                  }`}
                >
                  Masuk
                </Link>
                <Link
                  to="/register"
                  onClick={closeAllMenus}
                  className={`inline-flex min-h-10 items-center justify-center rounded-[10px] px-3.5 py-2 text-sm font-bold transition-colors lg:px-4 ${
                    isHeroTransparent
                      ? 'bg-[#FBF7F0] text-[var(--jk-ink)] hover:bg-[#EAE0CE] focus-visible:outline-[#FBF7F0]'
                      : 'bg-[var(--jk-wood-500)] text-white hover:bg-[var(--jk-wood-600)]'
                  }`}
                >
                  Daftar
                </Link>
              </div>
            )}
          </nav>

          {/* Mobile labeled Menu button */}
          <button
            ref={toggleBtnRef}
            type="button"
            onClick={() => {
              setSearchOpen(false);
              setMobileOpen((open) => !open);
            }}
            aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-[10px] border px-2.5 py-2 text-xs font-bold transition-colors sm:hidden ${
              isHeroTransparent
                ? 'border-[#FBF7F0]/45 bg-[#1F2D1A]/35 text-[#FBF7F0] focus-visible:outline-[#FBF7F0]'
                : 'border-[#2E2218]/25 bg-[#FBF7F0]/75 text-[var(--jk-ink)]'
            }`}
          >
            {mobileOpen ? (
              <>
                <FiX className="h-4 w-4" aria-hidden="true" />
                <span>Tutup</span>
              </>
            ) : (
              <>
                <FiMenu className="h-4 w-4" aria-hidden="true" />
                <span>Menu</span>
              </>
            )}
          </button>
        </div>

        {/* Floating Complete Kos Search Panel directly below Navbar (on /kos only) */}
        <AnimatePresence>
          {isSearchPanelVisible && (
            <motion.div
              id="navbar-kos-search-panel"
              key="navbar-kos-search-panel"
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
              className="pointer-events-auto mx-auto mt-2.5 max-w-[1040px] overflow-hidden rounded-[20px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] text-[var(--jk-ink)] shadow-[0_28px_64px_-20px_rgba(31,45,26,0.38)]"
            >
              <NavbarKosSearchPanel
                key={searchSession}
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
                onApply={handleApplySearch}
                onResetAll={handleResetSearch}
                onClose={() => setSearchOpen(false)}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobile navigation drawer */}
        <AnimatePresence initial={false}>
          {mobileOpen && (
            <motion.nav
              id="mobile-navigation"
              aria-label="Navigasi mobile"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{
                duration: shouldReduceMotion ? 0 : JK_MOTION.durationFast,
                ease: JK_MOTION.easeStandard,
              }}
              className={`pointer-events-auto mx-auto mt-2 rounded-[16px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)]/96 p-4 shadow-[var(--jk-shadow-overlay)] backdrop-blur-md sm:hidden ${
                isKosSearchRoute ? 'max-w-[1380px]' : 'max-w-[1200px]'
              }`}
            >
              <div className="flex flex-col gap-1.5 text-sm font-semibold">
                {navItems.map(({ label, to }) => {
                  const active = isActive(to);
                  return (
                    <Link
                      key={to}
                      to={to}
                      onClick={closeAllMenus}
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-11 items-center justify-between rounded-[10px] px-3.5 py-2.5 ${
                        active
                          ? 'bg-[var(--jk-sage-100)] font-bold text-[var(--jk-ink)]'
                          : 'text-[var(--jk-ink-body)] hover:bg-[var(--jk-sage-50)]'
                      }`}
                    >
                      <span>{label}</span>
                      {active && (
                        <span
                          className="h-2 w-2 rounded-full bg-[var(--jk-wood-500)]"
                          aria-hidden="true"
                        />
                      )}
                    </Link>
                  );
                })}

                <div className="mt-2 grid grid-cols-2 gap-2.5 border-t border-[var(--jk-cream-300)] pt-3">
                  {isAuthenticated ? (
                    <Link
                      to={dashboardHome}
                      onClick={closeAllMenus}
                      className="jk-btn-secondary col-span-2 text-sm"
                    >
                      Dashboard
                    </Link>
                  ) : (
                    <>
                      <Link
                        to="/login"
                        onClick={closeAllMenus}
                        className="jk-btn-outline text-sm"
                      >
                        Masuk
                      </Link>
                      <Link
                        to="/register"
                        onClick={closeAllMenus}
                        className="jk-btn-primary text-sm"
                      >
                        Daftar
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>
    </>
  );
}
