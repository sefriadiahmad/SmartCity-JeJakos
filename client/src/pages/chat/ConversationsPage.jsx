import { useState, useEffect, useCallback, useRef, useId, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { FiSearch, FiInbox, FiHome, FiMessageSquare, FiX } from 'react-icons/fi';
import api from '../../services/api';
import useAuth from '../../hooks/useAuth';
import { socket, connectSocket } from '../../services/socket';
import { getPhotoUrl } from '../../utils/imageUrl';
import { JK_MOTION } from '../../lib/gsap';
import ChatWindow from '../../components/chat/ChatWindow';

const FILTER_TABS = [
  { id: 'all', label: 'Semua' },
  { id: 'unread', label: 'Belum Dibaca' },
];

function isSameCalendarDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatConversationTime(isoString, referenceDate) {
  if (!isoString) return '';
  const target = new Date(isoString);
  if (Number.isNaN(target.getTime())) return '';

  if (isSameCalendarDay(target, referenceDate)) {
    return target.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  }

  const yesterday = new Date(referenceDate);
  yesterday.setDate(yesterday.getDate() - 1);
  if (isSameCalendarDay(target, yesterday)) {
    return 'Kemarin';
  }

  return target.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
  });
}

function ConvAvatar({ src, name }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (!showImage) {
    return (
      <div
        aria-hidden="true"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] text-sm font-bold text-[var(--jk-sage-700)]"
      >
        {(name || 'U')[0].toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name || 'Pengguna'}
      width={44}
      height={44}
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className="h-11 w-11 shrink-0 rounded-full border border-[var(--jk-sage-border)] object-cover"
    />
  );
}

export default function ConversationsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const shouldReduceMotion = useReducedMotion();
  const searchInputId = useId();
  const [todayRef] = useState(() => new Date());

  const selectedId = searchParams.get('id') ? parseInt(searchParams.get('id'), 10) : null;

  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');

  const prevUserIdRef = useRef(user?.id);
  useEffect(() => {
    if (prevUserIdRef.current && prevUserIdRef.current !== user?.id) {
      setSearchParams({});
    }
    prevUserIdRef.current = user?.id;
  }, [user?.id, setSearchParams]);

  useEffect(() => {
    if (user?.id) {
      connectSocket();
    }
  }, [user?.id]);

  const fetchConversations = useCallback(async () => {
    try {
      const res = await api.get('/conversations?limit=50');
      setConversations(res.data?.data || []);
    } catch {
      // ignore transient error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function initList() {
      try {
        const res = await api.get('/conversations?limit=50');
        if (active) setConversations(res.data?.data || []);
      } catch {
        // ignore transient error
      } finally {
        if (active) setLoading(false);
      }
    }
    initList();
    return () => {
      active = false;
    };
  }, [user?.id]);

  const handleSelectConversation = (id) => {
    setSearchParams({ id: String(id) });
  };

  const handleBackToList = () => {
    setSearchParams({});
  };

  useEffect(() => {
    const handleGlobalNewMessage = (payload) => {
      const incoming = payload?.message || payload;
      if (!incoming) return;

      const convId = parseInt(payload?.conversationId || incoming.conversation_id, 10);

      setConversations((prev) => {
        const index = prev.findIndex((c) => c.id === convId);
        if (index === -1) {
          fetchConversations();
          return prev;
        }

        const updated = [...prev];
        const target = { ...updated[index] };
        target.last_message = {
          id: incoming.id,
          content: incoming.content,
          sender_id: incoming.sender_id,
          is_read: incoming.is_read,
          created_at: incoming.created_at || new Date().toISOString(),
        };

        if (selectedId !== convId && incoming.sender_id !== user?.id) {
          target.unread_count = (target.unread_count || 0) + 1;
        }

        updated.splice(index, 1);
        return [target, ...updated];
      });
    };

    socket.on('newMessage', handleGlobalNewMessage);
    return () => {
      socket.off('newMessage', handleGlobalNewMessage);
    };
  }, [selectedId, user?.id, fetchConversations]);

  const unreadThreadCount = useMemo(
    () => conversations.filter((c) => (c.unread_count || 0) > 0).length,
    [conversations]
  );

  const filteredConversations = useMemo(() => {
    return conversations.filter((c) => {
      if (activeFilter === 'unread' && !(c.unread_count > 0)) {
        return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const otherName = (c.other_user?.name || '').toLowerCase();
      const kosName = (c.kos?.name || '').toLowerCase();
      const lastContent = (c.last_message?.content || '').toLowerCase();
      return otherName.includes(q) || kosName.includes(q) || lastContent.includes(q);
    });
  }, [conversations, activeFilter, searchQuery]);

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-w-0 w-full shrink-0 flex-col overflow-hidden bg-[var(--jk-cream-50)] md:h-[calc(100dvh-4.75rem)]">
      <h1 className="sr-only">Percakapan Langsung JeJakos</h1>

      {/* Full-Workspace Split Inbox */}
      <div className="flex min-h-0 flex-1 overflow-hidden bg-[var(--jk-cream-50)]">
        {/* Left Column: Conversations List */}
        <aside
          aria-label="Daftar percakapan"
          className={`h-full min-h-0 w-full shrink-0 flex-col border-r border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)] md:w-80 lg:w-96 ${
            selectedId ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Search & Quick Filter Bar */}
          <div className="shrink-0 space-y-2.5 border-b border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-3.5">
            <label htmlFor={searchInputId} className="sr-only">
              Cari percakapan, nama, atau properti kos
            </label>
            <div className="relative">
              <FiSearch
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--jk-muted)]"
                aria-hidden="true"
              />
              <input
                id={searchInputId}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama atau properti kos..."
                className="min-h-10 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] py-1.5 pl-9 pr-9 text-xs font-medium text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)] focus:border-[var(--jk-sage-600)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[var(--jk-muted)] hover:bg-[var(--jk-cream-200)] hover:text-[var(--jk-ink)]"
                >
                  <FiX className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Filter Tabs: Semua | Belum Dibaca */}
            <div
              role="tablist"
              aria-label="Filter percakapan"
              className="grid grid-cols-2 gap-1 rounded-[10px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-200)] p-1"
            >
              {FILTER_TABS.map((tab) => {
                const isActive = activeFilter === tab.id;
                const count = tab.id === 'all' ? conversations.length : unreadThreadCount;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveFilter(tab.id)}
                    className={`relative flex min-h-9 items-center justify-center gap-1.5 rounded-[8px] px-2.5 text-xs font-bold transition-colors ${
                      isActive
                        ? 'text-[var(--jk-ink)]'
                        : 'text-[var(--jk-muted)] hover:text-[var(--jk-ink)]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="chat-filter-tab"
                        transition={shouldReduceMotion ? { duration: 0 } : JK_MOTION.springSnappy}
                        className="absolute inset-0 rounded-[8px] bg-[var(--jk-cream-50)] shadow-[var(--jk-shadow-sm)]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                    <span
                      className={`jk-tabular relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none ${
                        tab.id === 'unread' && count > 0
                          ? 'bg-[var(--jk-wood-500)] text-white'
                          : isActive
                            ? 'bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]'
                            : 'bg-[var(--jk-cream-300)]/70 text-[var(--jk-ink-body)]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Conversations Thread List */}
          <div className="min-h-0 flex-1 divide-y divide-[var(--jk-cream-300)] overflow-y-auto">
            {loading ? (
              <div role="status" className="space-y-3 p-4">
                <span className="sr-only">Memuat daftar percakapan...</span>
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    aria-hidden="true"
                    className="h-16 animate-pulse rounded-[12px] bg-[var(--jk-cream-200)]"
                  />
                ))}
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-12 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-[12px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]">
                  <FiInbox className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="text-sm font-bold text-[var(--jk-ink)]">
                  {searchQuery
                    ? 'Percakapan tidak ditemukan'
                    : activeFilter === 'unread'
                      ? 'Semua pesan sudah dibaca'
                      : 'Belum ada percakapan'}
                </p>
                <p className="mt-1 max-w-[230px] text-xs leading-relaxed text-[var(--jk-muted)]">
                  {searchQuery
                    ? `Tidak ada hasil untuk "${searchQuery}".`
                    : activeFilter === 'unread'
                      ? 'Tidak ada pesan baru yang belum terbaca saat ini.'
                      : user?.role === 'pemilik'
                        ? 'Pesan dari calon penghuni yang menanyakan kos Anda akan muncul di sini.'
                        : 'Mulai percakapan langsung dengan pemilik melalui halaman detail kos pilihan Anda.'}
                </p>
                {activeFilter === 'unread' && !searchQuery && (
                  <button
                    type="button"
                    onClick={() => setActiveFilter('all')}
                    className="jk-btn-outline mt-4 min-h-10 px-4 text-xs font-bold"
                  >
                    Lihat Semua Percakapan
                  </button>
                )}
                {conversations.length === 0 && user?.role !== 'pemilik' && (
                  <Link
                    to="/dashboard/search"
                    className="jk-btn-primary mt-4 inline-flex min-h-10 items-center gap-1.5 px-4 text-xs font-bold"
                  >
                    <FiSearch className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cari Kos di Jambi</span>
                  </Link>
                )}
              </div>
            ) : (
              filteredConversations.map((c) => {
                const isSelected = selectedId === c.id;
                const photoSrc = c.other_user?.photo_url
                  ? getPhotoUrl(c.other_user.photo_url)
                  : null;
                const hasUnread = (c.unread_count || 0) > 0;
                const timeStr = formatConversationTime(c.last_message?.created_at, todayRef);

                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectConversation(c.id)}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`relative flex w-full items-center gap-3 p-3.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-[var(--jk-sage-100)]'
                        : 'hover:bg-[var(--jk-cream-100)]'
                    }`}
                  >
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-[var(--jk-wood-500)]"
                      />
                    )}

                    <ConvAvatar src={photoSrc} name={c.other_user?.name} />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="truncate text-sm font-bold text-[var(--jk-ink)]">
                          {c.other_user?.name || 'Pengguna'}
                        </h2>
                        <span className="jk-tabular shrink-0 text-[11px] font-medium text-[var(--jk-muted)]">
                          {timeStr}
                        </span>
                      </div>

                      {c.kos && (
                        <div className="mt-0.5 flex items-center gap-1 truncate text-[11px] font-semibold text-[var(--jk-sage-700)]">
                          <FiHome className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">{c.kos.name}</span>
                        </div>
                      )}

                      <div className="mt-1 flex items-center justify-between gap-2">
                        <p
                          className={`flex-1 truncate text-xs ${
                            hasUnread
                              ? 'font-bold text-[var(--jk-ink)]'
                              : 'text-[var(--jk-muted)]'
                          }`}
                        >
                          {c.last_message?.content || 'Belum ada pesan'}
                        </p>

                        {hasUnread && (
                          <span className="jk-tabular inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-[var(--jk-wood-500)] px-1.5 text-[10px] font-bold leading-5 text-white">
                            {c.unread_count}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Column: Active Chat Window or Empty State */}
        <section
          aria-label="Ruang percakapan aktif"
          className={`h-full min-h-0 min-w-0 flex-1 flex-col ${
            selectedId ? 'flex' : 'hidden md:flex'
          }`}
        >
          {selectedId ? (
            <ChatWindow
              conversationId={selectedId}
              currentUserId={user?.id}
              onBack={handleBackToList}
              onMessageSent={fetchConversations}
            />
          ) : (
            <div className="flex h-full flex-1 flex-col items-center justify-center bg-[var(--jk-cream-100)]/55 p-8 text-center">
              <div className="mb-3.5 flex h-14 w-14 items-center justify-center rounded-[14px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]">
                <FiMessageSquare className="h-7 w-7" aria-hidden="true" />
              </div>
              <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)]">
                Pilih Percakapan
              </h2>
              <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[var(--jk-muted)]">
                {conversations.length > 0
                  ? `Anda memiliki ${conversations.length} percakapan aktif${
                      unreadThreadCount > 0 ? ` (${unreadThreadCount} belum dibaca)` : ''
                    }. Pilih salah satu di panel kiri untuk membalas pesan secara langsung.`
                  : 'Semua percakapan real-time antara pencari dan pemilik kos akan tampil di area ini.'}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
