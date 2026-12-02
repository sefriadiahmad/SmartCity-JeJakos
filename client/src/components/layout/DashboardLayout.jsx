import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  FiAlertCircle,
  FiAward,
  FiBell,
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
  FiShield,
  FiSliders,
  FiStar,
  FiUserCheck,
  FiUsers,
  FiX,
} from 'react-icons/fi';
import useAuth from '../../hooks/useAuth';
import api from '../../services/api';
import { connectSocket, socket } from '../../services/socket';
import ChatbotWidget from '../chatbot/ChatbotWidget';

const baseLink = 'flex min-h-10 items-center gap-3 rounded-[14px] px-3 py-2 text-sm font-semibold transition-colors';

function UserAvatar({ avatar, user, size = 'h-10 w-10' }) {
  return <span className={`${size} flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#b9d5c7] bg-[#e6eee9] text-sm font-bold text-[#1f6b58]`}>
    {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : (user?.name || user?.email || 'U')[0].toUpperCase()}
  </span>;
}

export default function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState([]);
  const [unreadNotif, setUnreadNotif] = useState(0);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const serverBase = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace('/api', '') : 'http://localhost:5001';
  const avatar = user?.photo_url ? (user.photo_url.startsWith('http') ? user.photo_url : `${serverBase}${user.photo_url}`) : null;
  const home = user?.role === 'admin' ? '/admin/dashboard' : user?.role === 'pemilik' ? '/dashboard/ringkasan' : '/dashboard/ringkasan-pencari';

  const mainLinks = user?.role === 'admin'
    ? [
        { to: '/admin/dashboard', label: 'Ringkasan', Icon: FiGrid },
        { to: '/admin/users', label: 'Pengguna', Icon: FiUsers },
        { to: '/admin/kos', label: 'Data Kos', Icon: FiHome },
        { to: '/admin/rooms', label: 'Daftar Kamar', Icon: FiLayers },
        { to: '/admin/reviews', label: 'Ulasan', Icon: FiBookOpen },
      ]
    : user?.role === 'pemilik'
      ? [
          { to: '/dashboard/ringkasan', label: 'Ringkasan', Icon: FiPieChart },
          { to: '/dashboard', label: 'Properti & Kos', Icon: FiGrid },
          { to: '/dashboard?tab=bookings', label: 'Pesanan Masuk', Icon: FiClipboard },
          { to: '/mitra/penghuni', label: 'Penghuni & Sewa', Icon: FiUserCheck },
          { to: '/dashboard?tab=invoices', label: 'Tagihan', Icon: FiBookOpen },
          { to: '/complaints', label: 'Pengaduan', Icon: FiAlertCircle },
          { to: '/mitra/ulasan', label: 'Ulasan', Icon: FiStar },
        ]
      : [
          { to: '/dashboard/ringkasan-pencari', label: 'Ringkasan', Icon: FiPieChart },
          { to: '/dashboard/search', label: 'Cari Kos', Icon: FiSearch },
          { to: '/bookings', label: 'Pemesanan Saya', Icon: FiClipboard },
          { to: '/invoices', label: 'Tagihan Saya', Icon: FiBookOpen },
          { to: '/complaints', label: 'Pengaduan', Icon: FiAlertCircle },
        ];

  const mitraLinks = user?.role === 'pemilik'
    ? [
        { to: '/mitra/verifikasi', label: 'Verifikasi Usaha', Icon: FiShield },
        { to: '/mitra/langganan', label: 'Langganan', Icon: FiAward },
      ]
    : [];

  const accountLinks = [
    { to: '/conversations', label: 'Pesan', Icon: FiMessageCircle },
    ...(user?.role === 'pemilik' ? [{ to: '/mitra/pengaturan', label: 'Pengaturan Mitra', Icon: FiSliders }] : []),
    { to: '/profile', label: 'Profil Saya', Icon: FiSettings },
  ];

  const titleByPath = {
    '/bookings': 'Pemesanan Saya',
    '/dashboard/search': 'Cari Kos',
    '/dashboard/ringkasan-pencari': 'Ringkasan',
    '/invoices': 'Tagihan Saya',
    '/complaints': 'Tiket Pengaduan',
    '/conversations': 'Pesan',
    '/profile': 'Profil Saya',
    '/dashboard': 'Properti & Kos',
    '/dashboard/ringkasan': 'Ringkasan Mitra',
    '/mitra/verifikasi': 'Verifikasi & Profil Usaha',
    '/mitra/penghuni': 'Penghuni & Riwayat Sewa',
    '/mitra/ulasan': 'Ulasan & Reputasi',
    '/mitra/langganan': 'Langganan Mitra',
    '/mitra/pengaturan': 'Pengaturan Mitra',
    '/admin/dashboard': 'Ringkasan',
    '/admin/users': 'Kelola Pengguna',
    '/admin/kos': 'Data Kos',
    '/admin/rooms': 'Daftar Kamar',
    '/admin/reviews': 'Moderasi Ulasan',
  };
  const pemilikTabTitles = { bookings: 'Pesanan Masuk', invoices: 'Tagihan Penghuni' };
  const tabParam = new URLSearchParams(location.search).get('tab');
  const title = (location.pathname === '/dashboard' && pemilikTabTitles[tabParam]) || titleByPath[location.pathname] || (location.pathname.startsWith('/admin') ? 'Panel Admin' : 'Dashboard');

  useEffect(() => {
    let timer;
    const loadUnread = async () => { try { const res = await api.get('/conversations/unread-count'); setUnread(res.data?.unread_count || 0); } catch { setUnread(0); } };
    const loadMitraNotifs = async () => {
      if (user?.role !== 'pemilik') return;
      try {
        const res = await api.get('/mitra/notifications?limit=10');
        setNotifs(res.data?.notifications || []);
        setUnreadNotif(res.data?.unread_count || 0);
      } catch {
        // ignore
      }
    };
    const onMessage = (payload) => {
      const message = payload?.message || payload;
      if (!message || message.sender_id === user?.id) return;
      setUnread((value) => value + 1);
      setToast({ id: payload?.conversationId || message.conversation_id, name: message.sender?.name || 'Pesan baru', content: message.content });
      clearTimeout(timer);
      timer = setTimeout(() => setToast(null), 5000);
    };
    connectSocket();
    loadUnread();
    loadMitraNotifs();
    socket.on('newMessage', onMessage);
    return () => { clearTimeout(timer); socket.off('newMessage', onMessage); };
  }, [user?.id, user?.role]);

  const markAllNotifsRead = async () => {
    try {
      await api.put('/mitra/notifications/read', {});
      setNotifs((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadNotif(0);
    } catch {
      // ignore
    }
  };

  const logoutUser = async () => { setMobileOpen(false); setProfileOpen(false); await logout(); navigate('/'); };
  const menuLink = ({ to, label, Icon }, mobile = false) => {
    const [linkPath, linkSearch] = to.split('?');
    const currentSearch = location.search;
    const isActive = location.pathname === linkPath && (linkSearch ? currentSearch === `?${linkSearch}` : !currentSearch || currentSearch === '?');
    return (
      <Link
        key={`${to}-${label}`}
        to={to}
        onClick={() => setMobileOpen(false)}
        className={`${baseLink} ${mobile ? 'text-[#31564c] hover:bg-[#e6eee9]' : isActive ? 'bg-[#e6eee9] text-[#18352f] ring-1 ring-[#b9d5c7]' : 'text-[#60736d] hover:bg-[#f5efe4] hover:text-[#18352f]'}`}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className="truncate">{label}</span>
        {to === '/conversations' && unread > 0 && (
          <span className="ml-auto min-w-5 rounded-full bg-[#b84c4c] px-1 text-center text-[10px] leading-5 text-white">{unread > 99 ? '99+' : unread}</span>
        )}
      </Link>
    );
  };
  const profile = <Link to="/profile" onClick={() => setMobileOpen(false)} className="flex items-center gap-3"><UserAvatar avatar={avatar} user={user} /><span className="min-w-0"><strong className="block truncate text-sm text-[#18352f]">{user?.name || user?.email}</strong><span className="block pt-0.5 text-[10px] font-bold uppercase tracking-wider text-[#1f6b58]">{user?.role === 'pemilik' ? 'Mitra Pemilik' : user?.role}</span></span></Link>;

  return <div className="min-h-screen bg-[#f5f7f3] md:grid md:grid-cols-[17rem_minmax(0,1fr)]">
    <aside className="fixed inset-y-0 left-0 z-50 hidden w-[17rem] flex-col overflow-y-auto border-r border-[#dce7e1] bg-[#fffcf7] p-4 md:flex">
      <Link to={home} className="flex items-center gap-3 rounded-2xl px-3 py-1 text-[#18352f]"><img src="/logo_jejakos.png" alt="JeJakos" className="h-12 w-12 rounded-xl object-contain" /><span><strong className="block text-lg leading-tight">JeJakos</strong><span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#1f6b58]">{user?.role === 'pemilik' ? 'Portal Mitra' : 'Jambi'}</span></span></Link>
      <div className="mt-6"><p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#60736d]">Workspace</p><nav className="space-y-1">{mainLinks.map((item) => menuLink(item))}</nav></div>
      {mitraLinks.length > 0 && (
        <div className="mt-5 border-t border-[#dce7e1] pt-5"><p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#60736d]">Kemitraan</p><nav className="space-y-1">{mitraLinks.map((item) => menuLink(item))}</nav></div>
      )}
      <div className="mt-5 border-t border-[#dce7e1] pt-5"><p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#60736d]">Akun</p><nav className="space-y-1">{accountLinks.map((item) => menuLink(item))}</nav></div>
      <div className="mt-auto pt-4"><div className="rounded-2xl border border-[#dce7e1] bg-[#f5efe4] p-3.5">{profile}<button type="button" onClick={logoutUser} className="mt-3 flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-bold text-[#60736d] transition hover:bg-[#fffcf7] hover:text-[#b84c4c]">Keluar <FiLogOut className="h-3.5 w-3.5" /></button></div></div>
    </aside>
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-[#dce7e1] bg-[#fffcf7] px-4 md:hidden"><Link to={home} className="font-extrabold text-[#1f6b58]">JeJakos</Link><button type="button" onClick={() => setMobileOpen((value) => !value)} aria-label={mobileOpen ? 'Tutup menu dashboard' : 'Buka menu dashboard'} aria-expanded={mobileOpen} aria-controls="dashboard-mobile-navigation" className="min-h-11 min-w-11 rounded-xl p-2 text-[#31564c] hover:bg-[#e6eee9]">{mobileOpen ? <FiX className="h-6 w-6" /> : <FiMenu className="h-6 w-6" />}</button></header>
    {mobileOpen && <div id="dashboard-mobile-navigation" className="fixed inset-x-0 top-16 z-40 max-h-[82vh] overflow-y-auto border-b border-[#dce7e1] bg-[#fffcf7] p-4 shadow-xl md:hidden"><div className="mb-4 rounded-2xl border border-[#dce7e1] bg-[#f5efe4] p-3.5">{profile}</div><nav className="space-y-1">{[...mainLinks, ...mitraLinks, ...accountLinks].map((item) => menuLink(item, true))}</nav><button type="button" onClick={logoutUser} className="mt-3 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-[#b84c4c] hover:bg-[#fff2ed]"><FiLogOut className="h-4 w-4" />Keluar</button></div>}
    <section className="min-w-0 md:col-start-2"><header className="sticky top-0 z-30 hidden h-20 items-center justify-between border-b border-[#dce7e1] bg-[#fffcf7] px-7 lg:px-10 md:flex"><div><p className="jk-label">{user?.role === 'pemilik' ? 'JeJakos / Portal Mitra' : 'JeJakos / Workspace'}</p><h1 className="mt-1 text-xl font-extrabold text-[#18352f]">{title}</h1></div><div className="flex items-center gap-3">
      {user?.role === 'pemilik' && (
        <div className="relative">
          <button
            type="button"
            onClick={() => { setNotifOpen((v) => !v); setProfileOpen(false); }}
            aria-label="Notifikasi Mitra"
            className="relative flex h-10 w-10 items-center justify-center rounded-[14px] border border-[#dce7e1] bg-[#fffcf7] text-[#31564c] hover:border-[#1f6b58]"
          >
            <FiBell className="h-4 w-4" />
            {unreadNotif > 0 && (
              <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-[#c9784a] px-1 text-center text-[10px] font-bold leading-4 text-white">
                {unreadNotif > 9 ? '9+' : unreadNotif}
              </span>
            )}
          </button>
          {notifOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 rounded-2xl border border-[#dce7e1] bg-[#fffcf7] p-3 shadow-xl">
              <div className="flex items-center justify-between border-b border-[#dce7e1] pb-2">
                <span className="text-xs font-bold text-[#18352f]">Notifikasi Mitra</span>
                {unreadNotif > 0 && (
                  <button type="button" onClick={markAllNotifsRead} className="text-[11px] font-bold text-[#1f6b58] hover:underline">
                    Tandai dibaca
                  </button>
                )}
              </div>
              <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto">
                {notifs.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#60736d]">Belum ada notifikasi.</p>
                ) : (
                  notifs.map((n) => (
                    <Link
                      key={n.id}
                      to={n.link || '/dashboard/ringkasan'}
                      onClick={() => setNotifOpen(false)}
                      className={`block rounded-xl p-2.5 text-xs transition hover:bg-[#e6eee9] ${n.is_read ? 'opacity-75' : 'bg-[#f5efe4]/60'}`}
                    >
                      <p className="font-bold text-[#18352f]">{n.title}</p>
                      <p className="mt-0.5 text-[11px] text-[#60736d]">{n.message}</p>
                    </Link>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}
      <Link to="/dashboard/search" className="flex items-center gap-2 rounded-[14px] border border-[#dce7e1] bg-[#fffcf7] px-3.5 py-2 text-sm font-bold text-[#31564c] shadow-sm transition hover:border-[#1f6b58] hover:text-[#1f6b58]"><FiSearch className="h-4 w-4" />Cari Kos</Link><div className="relative border-l border-[#dce7e1] pl-4"><button type="button" onClick={() => { setProfileOpen((value) => !value); setNotifOpen(false); }} aria-expanded={profileOpen} aria-haspopup="menu" className="rounded-xl p-1.5 hover:bg-[#e6eee9]"><UserAvatar avatar={avatar} user={user} /></button>{profileOpen && <div role="menu" className="absolute right-0 top-full mt-2 w-64 rounded-2xl border border-[#dce7e1] bg-[#fffcf7] p-3 shadow-xl"><div className="border-b border-[#dce7e1] px-2 pb-2"><p className="truncate text-xs font-bold text-[#18352f]">{user?.name || user?.email}</p><p className="mt-0.5 text-[10px] font-semibold uppercase text-[#60736d]">{user?.role === 'pemilik' ? 'Mitra Pemilik' : user?.role}</p><p className="mt-1 truncate text-xs text-[#60736d]">{user?.email}</p></div><Link to="/profile" onClick={() => setProfileOpen(false)} className="mt-2 block rounded-xl px-2 py-2 text-xs font-semibold text-[#31564c] hover:bg-[#e6eee9]">Profil Saya</Link><button type="button" onClick={logoutUser} className="mt-1 flex w-full items-center justify-between rounded-xl px-2 py-2 text-xs font-bold text-[#b84c4c] hover:bg-[#fff2ed]">Keluar <FiLogOut className="h-3.5 w-3.5" /></button></div>}</div></div></header><main className="min-h-[calc(100vh-5rem)]"><Outlet /></main></section>
    {user?.role === 'pencari' && <ChatbotWidget />}
    {toast && <Link role="status" aria-live="polite" to={`/conversations?id=${toast.id}`} onClick={() => { setToast(null); setUnread((value) => Math.max(0, value - 1)); }} className="fixed right-4 top-20 z-60 flex w-[calc(100%-2rem)] gap-3 rounded-2xl border border-[#b9d5c7] bg-[#fffcf7] p-3.5 shadow-xl sm:w-90 md:top-5"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e6eee9] text-[#1f6b58]"><FiMessageCircle /></span><span className="min-w-0 flex-1"><strong className="block truncate text-xs text-[#18352f]">Pesan baru dari {toast.name}</strong><span className="mt-0.5 block truncate text-xs text-[#60736d]">{toast.content}</span></span><FiChevronRight className="mt-2 h-4 w-4 text-[#1f6b58]" /></Link>}
  </div>;
}
