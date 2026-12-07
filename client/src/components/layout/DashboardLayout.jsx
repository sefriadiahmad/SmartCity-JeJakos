import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  FiAlertCircle,
  FiBookOpen,
  FiChevronRight,
  FiClipboard,
  FiGrid,
  FiHome,
  FiLayers,
  FiLogOut,
  FiMenu,
  FiMessageCircle,
  FiPieChart,
  FiSearch,
  FiSettings,
  FiUsers,
  FiX,
} from 'react-icons/fi';
import useAuth from '../../hooks/useAuth';
import api from '../../services/api';
import { connectSocket, socket } from '../../services/socket';
import { JK_MOTION } from '../../lib/gsap';
import ChatbotWidget from '../chatbot/ChatbotWidget';

function UserAvatar({ avatar, user, size = 'h-10 w-10' }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(avatar) && failedSrc !== avatar;

  return (
    <span
      className={`${size} flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] text-sm font-bold text-[var(--jk-sage-700)]`}
    >
      {showImage ? (
        <img
          src={avatar}
          alt=""
          width={40}
          height={40}
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(avatar)}
          className="h-full w-full object-cover"
        />
      ) : (
        (user?.name || user?.email || 'U')[0].toUpperCase()
      )}
    </span>
  );
}

export default function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();

  const mobileMenuBtnRef = useRef(null);
  const profileBtnRef = useRef(null);
  const profileMenuRef = useRef(null);

  const serverBase = import.meta.env.VITE_API_URL
    ? import.meta.env.VITE_API_URL.replace('/api', '')
    : 'http://localhost:5001';
  const avatar = user?.photo_url
    ? user.photo_url.startsWith('http')
      ? user.photo_url
      : `${serverBase}${user.photo_url}`
    : null;
  const home =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user?.role === 'pemilik'
        ? '/dashboard/ringkasan'
        : '/dashboard/ringkasan-pencari';

  const mainLinks =
    user?.role === 'admin'
      ? [
          { to: '/admin/dashboard', label: 'Ringkasan', Icon: FiGrid },
          { to: '/admin/users', label: 'Pengguna', Icon: FiUsers },
          { to: '/admin/kos', label: 'Data Kos', Icon: FiHome },
          { to: '/admin/rooms', label: 'Daftar Kamar', Icon: FiLayers },
          { to: '/admin/reviews', label: 'Ulasan', Icon: FiBookOpen },
          { to: '/admin/complaints', label: 'Pantau Pengaduan', Icon: FiAlertCircle },
        ]
      : user?.role === 'pemilik'
        ? [
            { to: '/dashboard/ringkasan', label: 'Ringkasan', Icon: FiPieChart },
            { to: '/dashboard', label: 'Kelola Kos', Icon: FiGrid },
            { to: '/dashboard?tab=bookings', label: 'Pesanan Masuk', Icon: FiClipboard },
            { to: '/dashboard?tab=invoices', label: 'Tagihan', Icon: FiBookOpen },
          ]
        : [
            { to: '/dashboard/ringkasan-pencari', label: 'Ringkasan', Icon: FiPieChart },
            { to: '/dashboard/search', label: 'Cari Kos', Icon: FiSearch },
            { to: '/bookings', label: 'Pemesanan Saya', Icon: FiClipboard },
            { to: '/invoices', label: 'Tagihan Saya', Icon: FiBookOpen },
          ];

  const accountLinks =
    user?.role === 'admin'
      ? [
          { to: '/conversations', label: 'Pesan', Icon: FiMessageCircle },
          { to: '/profile', label: 'Profil Saya', Icon: FiSettings },
        ]
      : [
          { to: '/conversations', label: 'Pesan', Icon: FiMessageCircle },
          { to: '/complaints', label: 'Pengaduan', Icon: FiAlertCircle },
          { to: '/profile', label: 'Profil Saya', Icon: FiSettings },
        ];

  const titleByPath = {
    '/bookings': 'Pemesanan Saya',
    '/dashboard/search': 'Cari Kos',
    '/dashboard/ringkasan-pencari': 'Ringkasan Pencari',
    '/invoices': 'Tagihan Saya',
    '/conversations': 'Pesan',
    '/complaints': 'Pengaduan',
    '/complaints/admin': 'Pengaduan',
    '/profile': 'Profil Saya',
    '/dashboard': 'Kelola Kos',
    '/dashboard/ringkasan': 'Ringkasan Pemilik',
    '/admin/dashboard': 'Ringkasan Admin',
    '/admin/users': 'Kelola Pengguna',
    '/admin/kos': 'Data Kos',
    '/admin/rooms': 'Daftar Kamar',
    '/admin/reviews': 'Moderasi Ulasan',
    '/admin/complaints': 'Pantau Pengaduan',
  };

  const pemilikTabTitles = { bookings: 'Pesanan Masuk', invoices: 'Tagihan Penghuni' };
  const tabParam = new URLSearchParams(location.search).get('tab');
  const title =
    (location.pathname === '/dashboard' && pemilikTabTitles[tabParam]) ||
    titleByPath[location.pathname] ||
    (location.pathname.startsWith('/admin') ? 'Panel Admin' : 'Dashboard');

  useEffect(() => {
    let timer;
    const loadUnread = async () => {
      try {
        const res = await api.get('/conversations/unread-count');
        setUnread(res.data?.unread_count || 0);
      } catch {
        setUnread(0);
      }
    };
    const onMessage = (payload) => {
      const message = payload?.message || payload;
      if (!message || message.sender_id === user?.id) return;
      setUnread((value) => value + 1);
      setToast({
        id: payload?.conversationId || message.conversation_id,
        name: message.sender?.name || 'Pesan baru',
        content: message.content,
      });
      clearTimeout(timer);
      timer = setTimeout(() => setToast(null), 5000);
    };
    connectSocket();
    loadUnread();
    socket.on('newMessage', onMessage);
    return () => {
      clearTimeout(timer);
      socket.off('newMessage', onMessage);
    };
  }, [user?.id]);

  // Mobile drawer Escape dismiss + focus return
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const returnEl = mobileMenuBtnRef.current;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      returnEl?.focus();
    };
  }, [mobileOpen]);

  // Desktop profile menu Escape & click-outside dismiss
  useEffect(() => {
    if (!profileOpen) return undefined;
    const returnEl = profileBtnRef.current;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setProfileOpen(false);
        returnEl?.focus();
      }
    };
    const onClickOutside = (event) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target) &&
        !profileBtnRef.current?.contains(event.target)
      ) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [profileOpen]);

  const logoutUser = async () => {
    setMobileOpen(false);
    setProfileOpen(false);
    await logout();
    navigate('/');
  };

  const checkActive = (to) => {
    const [linkPath, linkSearch] = to.split('?');
    if (location.pathname !== linkPath) return false;
    if (linkSearch) {
      const expected = new URLSearchParams(linkSearch);
      const actual = new URLSearchParams(location.search);
      for (const [key, val] of expected.entries()) {
        if (actual.get(key) !== val) return false;
      }
      return true;
    }
    if (linkPath === '/dashboard') {
      return !new URLSearchParams(location.search).get('tab');
    }
    return true;
  };

  const renderNavLink = ({ to, label, Icon }, mobile = false) => {
    const isActive = checkActive(to);
    return (
      <Link
        key={`${to}-${label}`}
        to={to}
        onClick={() => setMobileOpen(false)}
        aria-current={isActive ? 'page' : undefined}
        className={`relative flex min-h-11 items-center gap-3 rounded-[12px] px-3.5 py-2.5 text-sm transition-colors ${
          isActive
            ? 'bg-[var(--jk-sage-100)] font-bold text-[var(--jk-ink)]'
            : 'font-semibold text-[var(--jk-muted)] hover:bg-[var(--jk-cream-100)] hover:text-[var(--jk-ink)]'
        }`}
      >
        {isActive && !mobile && (
          <motion.span
            layoutId="dash-active-rail"
            transition={shouldReduceMotion ? { duration: 0 } : JK_MOTION.springSnappy}
            className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-[var(--jk-wood-500)]"
            aria-hidden="true"
          />
        )}
        {isActive && mobile && (
          <span
            className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-[var(--jk-wood-500)]"
            aria-hidden="true"
          />
        )}
        <Icon
          className={`h-4 w-4 shrink-0 ${
            isActive ? 'text-[var(--jk-wood-500)]' : 'text-[var(--jk-sage-600)]'
          }`}
          aria-hidden="true"
        />
        <span className="truncate">{label}</span>
        {to === '/conversations' && unread > 0 && (
          <span className="jk-tabular ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-[var(--jk-wood-500)] px-1.5 text-[11px] font-bold leading-5 text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </Link>
    );
  };

  const profileSnippet = (
    <Link
      to="/profile"
      onClick={() => setMobileOpen(false)}
      className="flex min-h-11 items-center gap-3 rounded-[10px]"
    >
      <UserAvatar avatar={avatar} user={user} />
      <span className="min-w-0">
        <strong className="block truncate text-sm font-bold text-[var(--jk-ink)]">
          {user?.name || user?.email}
        </strong>
        <span className="block pt-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--jk-sage-700)]">
          {user?.role}
        </span>
      </span>
    </Link>
  );

  return (
    <div className="min-h-dvh bg-[var(--jk-cream-50)] text-[var(--jk-ink)] md:grid md:grid-cols-[260px_minmax(0,1fr)]">
      <a href="#main-content" className="jk-skip-link">
        Lewati ke konten utama
      </a>

      {/* Desktop fixed sidebar (260px, --jk-sage-50) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[260px] flex-col border-r border-[var(--jk-cream-300)] bg-[var(--jk-sage-50)] px-4 py-5 md:flex">
        <Link
          to={home}
          className="flex min-h-12 items-center gap-3 rounded-[12px] px-2 py-1 text-[var(--jk-ink)]"
        >
          <img
            src="/logo_jejakos.png"
            alt="JeJakos"
            width={40}
            height={40}
            className="h-10 w-10 rounded-[10px] object-contain"
          />
          <span>
            <strong className="jk-display block text-xl font-semibold leading-tight text-[var(--jk-ink)]">
              JeJakos
            </strong>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[var(--jk-sage-700)]">
              Jambi Workspace
            </span>
          </span>
        </Link>

        <div className="mt-7 flex-1 space-y-6 overflow-y-auto pr-0.5">
          <div>
            <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--jk-muted)]">
              Workspace
            </p>
            <nav aria-label="Menu utama dashboard" className="space-y-1">
              {mainLinks.map((item) => renderNavLink(item))}
            </nav>
          </div>

          <div className="border-t border-[var(--jk-sage-200)] pt-5">
            <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--jk-muted)]">
              Akun
            </p>
            <nav aria-label="Menu akun dashboard" className="space-y-1">
              {accountLinks.map((item) => renderNavLink(item))}
            </nav>
          </div>
        </div>

        <div className="mt-4 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-3">
          {profileSnippet}
          <button
            type="button"
            onClick={logoutUser}
            className="mt-2.5 flex min-h-10 w-full items-center justify-between rounded-[10px] px-3 py-2 text-xs font-bold text-[var(--jk-muted)] transition-colors hover:bg-[var(--jk-danger-bg)] hover:text-[var(--jk-danger-text)]"
          >
            <span>Keluar dari Akun</span>
            <FiLogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </aside>

      {/* Mobile sticky top header (< md) */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)]/95 px-4 backdrop-blur-md md:hidden">
        <Link to={home} className="flex min-h-11 items-center gap-2.5">
          <img
            src="/logo_jejakos.png"
            alt=""
            width={32}
            height={32}
            className="h-8 w-8 rounded-[8px] object-contain"
          />
          <span className="jk-display text-lg font-semibold text-[var(--jk-ink)]">JeJakos</span>
        </Link>

        <button
          ref={mobileMenuBtnRef}
          type="button"
          onClick={() => setMobileOpen((value) => !value)}
          aria-label={mobileOpen ? 'Tutup menu dashboard' : 'Buka menu dashboard'}
          aria-expanded={mobileOpen}
          aria-controls="dashboard-mobile-navigation"
          className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] px-3 py-2 text-xs font-bold text-[var(--jk-ink)] hover:bg-[var(--jk-sage-50)]"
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
      </header>

      {/* Mobile slide-over drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            key="dash-mobile-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : JK_MOTION.durationFast }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileOpen(false);
            }}
            className="fixed inset-0 z-50 flex bg-[#1F2D1A]/50 backdrop-blur-[2px] md:hidden"
          >
            <motion.div
              id="dashboard-mobile-navigation"
              role="dialog"
              aria-modal="true"
              aria-label="Navigasi dashboard"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -28 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, x: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -24 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { duration: 0.22, ease: JK_MOTION.easeStandard }
              }
              className="flex h-dvh w-[280px] max-w-[85vw] flex-col border-r border-[var(--jk-cream-300)] bg-[var(--jk-sage-50)] p-4 shadow-[var(--jk-shadow-overlay)]"
            >
              <div className="flex items-center justify-between pb-4">
                <Link
                  to={home}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5"
                >
                  <img
                    src="/logo_jejakos.png"
                    alt=""
                    width={32}
                    height={32}
                    className="h-8 w-8 rounded-[8px] object-contain"
                  />
                  <span className="jk-display text-lg font-semibold text-[var(--jk-ink)]">
                    JeJakos
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Tutup navigasi"
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-[10px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] text-[var(--jk-ink)]"
                >
                  <FiX className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="mb-4 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-3">
                {profileSnippet}
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto">
                <div>
                  <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--jk-muted)]">
                    Workspace
                  </p>
                  <nav className="space-y-1">
                    {mainLinks.map((item) => renderNavLink(item, true))}
                  </nav>
                </div>

                <div className="border-t border-[var(--jk-sage-200)] pt-4">
                  <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--jk-muted)]">
                    Akun
                  </p>
                  <nav className="space-y-1">
                    {accountLinks.map((item) => renderNavLink(item, true))}
                  </nav>
                </div>
              </div>

              <button
                type="button"
                onClick={logoutUser}
                className="mt-3 flex min-h-11 w-full items-center justify-between rounded-[12px] border border-[var(--jk-danger-fill)]/30 bg-[var(--jk-danger-bg)] px-3.5 py-2.5 text-sm font-bold text-[var(--jk-danger-text)]"
              >
                <span>Keluar</span>
                <FiLogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main workspace column */}
      <div className="flex min-h-[calc(100dvh-4rem)] min-w-0 flex-col md:col-start-2 md:min-h-dvh">
        <header className="sticky top-0 z-30 hidden h-[76px] items-center justify-between border-b border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)]/94 px-6 backdrop-blur-md md:flex lg:px-10">
          <div className="min-w-0">
            <p className="jk-label text-[var(--jk-sage-700)]">JeJakos / Workspace</p>
            <p className="jk-display mt-0.5 truncate text-xl font-semibold text-[var(--jk-ink)]">
              {title}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <Link
              to="/dashboard/search"
              className="inline-flex min-h-11 items-center gap-2 rounded-[11px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2 text-xs font-bold text-[var(--jk-ink)] transition-colors hover:border-[var(--jk-sage-border)] hover:bg-[var(--jk-sage-50)]"
            >
              <FiSearch className="h-4 w-4 text-[var(--jk-wood-500)]" aria-hidden="true" />
              <span>Cari Kos</span>
            </Link>

            <div className="relative border-l border-[var(--jk-cream-300)] pl-3">
              <button
                ref={profileBtnRef}
                type="button"
                onClick={() => setProfileOpen((value) => !value)}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                aria-label="Menu akun pengguna"
                className="flex min-h-11 items-center gap-2 rounded-[12px] p-1 transition-colors hover:bg-[var(--jk-sage-50)]"
              >
                <UserAvatar avatar={avatar} user={user} size="h-9 w-9" />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    ref={profileMenuRef}
                    role="menu"
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ duration: shouldReduceMotion ? 0 : JK_MOTION.durationFast }}
                    className="absolute right-0 top-full mt-2 w-64 rounded-[16px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] p-3 shadow-[var(--jk-shadow-overlay)]"
                  >
                    <div className="border-b border-[var(--jk-cream-300)] px-2 pb-2.5">
                      <p className="truncate text-sm font-bold text-[var(--jk-ink)]">
                        {user?.name || user?.email}
                      </p>
                      <p className="mt-0.5 text-[11px] font-bold uppercase tracking-wider text-[var(--jk-sage-700)]">
                        {user?.role}
                      </p>
                      <p className="mt-1 truncate text-xs text-[var(--jk-muted)]">{user?.email}</p>
                    </div>
                    <div className="mt-2 space-y-1">
                      <Link
                        to="/profile"
                        role="menuitem"
                        onClick={() => setProfileOpen(false)}
                        className="flex min-h-10 items-center rounded-[10px] px-2.5 py-2 text-xs font-semibold text-[var(--jk-ink)] hover:bg-[var(--jk-sage-50)]"
                      >
                        Profil Saya
                      </Link>
                      <Link
                        to="/"
                        role="menuitem"
                        onClick={() => setProfileOpen(false)}
                        className="flex min-h-10 items-center rounded-[10px] px-2.5 py-2 text-xs font-semibold text-[var(--jk-ink)] hover:bg-[var(--jk-sage-50)]"
                      >
                        Beranda Publik
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={logoutUser}
                        className="flex min-h-10 w-full items-center justify-between rounded-[10px] px-2.5 py-2 text-xs font-bold text-[var(--jk-danger-text)] hover:bg-[var(--jk-danger-bg)]"
                      >
                        <span>Keluar</span>
                        <FiLogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        <main id="main-content" className="flex min-w-0 flex-1 flex-col">
          <Outlet />
        </main>
      </div>

      {user?.role === 'pencari' && <ChatbotWidget />}

      {/* Socket.IO real-time message toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="dashboard-message-toast"
            role="status"
            aria-live="polite"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: shouldReduceMotion ? 0 : JK_MOTION.durationFast }}
            className="fixed right-4 top-20 z-[60] flex w-[calc(100%-2rem)] items-center gap-3 rounded-[16px] border border-[var(--jk-sage-border)] bg-[var(--jk-cream-50)] p-3.5 shadow-[var(--jk-shadow-overlay)] sm:w-96 md:top-5"
          >
            <Link
              to={`/conversations?id=${toast.id}`}
              onClick={() => {
                setToast(null);
                setUnread((value) => Math.max(0, value - 1));
              }}
              className="flex min-w-0 flex-1 items-center gap-3"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]">
                <FiMessageCircle className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block truncate text-xs font-bold text-[var(--jk-ink)]">
                  Pesan baru dari {toast.name}
                </strong>
                <span className="mt-0.5 block truncate text-xs text-[var(--jk-muted)]">
                  {toast.content}
                </span>
              </span>
              <FiChevronRight className="h-4 w-4 shrink-0 text-[var(--jk-wood-500)]" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Tutup notifikasi pesan"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--jk-muted)] hover:bg-[var(--jk-cream-200)] hover:text-[var(--jk-ink)]"
            >
              <FiX className="h-4 w-4" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
