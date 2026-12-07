import { useState, useEffect, useRef, useCallback, useId, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  FiAlertTriangle,
  FiAlertCircle,
  FiMessageSquare,
  FiMessageCircle,
  FiHome,
  FiX,
  FiChevronLeft,
  FiChevronRight,
  FiSend,
} from 'react-icons/fi';
import api from '../../services/api';
import {
  socket,
  joinConversation,
  leaveConversation,
  sendSocketMessage,
  markSocketRead,
} from '../../services/socket';
import { getPhotoUrl } from '../../utils/imageUrl';
import MessageBubble from './MessageBubble';

function getLocalDateKey(isoString) {
  if (!isoString) return 'unknown';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'unknown';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

function formatDateDividerLabel(isoString, referenceDate) {
  if (!isoString) return '';
  const target = new Date(isoString);
  if (Number.isNaN(target.getTime())) return '';

  const sameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (sameDay(target, referenceDate)) return 'Hari ini';

  const yesterday = new Date(referenceDate);
  yesterday.setDate(yesterday.getDate() - 1);
  if (sameDay(target, yesterday)) return 'Kemarin';

  return target.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function PeerAvatar({ src, name }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (!showImage) {
    return (
      <div
        aria-hidden="true"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] text-sm font-bold text-[var(--jk-sage-700)]"
      >
        {(name || 'U')[0].toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name || 'Pengguna'}
      width={40}
      height={40}
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className="h-10 w-10 shrink-0 rounded-full border border-[var(--jk-sage-border)] object-cover"
    />
  );
}

export default function ChatWindow({
  conversationId,
  currentUserId,
  onBack,
  onMessageSent,
}) {
  const inputId = useId();
  const [todayRef] = useState(() => new Date());
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputContent, setInputContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [isConnected, setIsConnected] = useState(() => Boolean(socket.connected));

  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const inputRef = useRef(null);

  const scrollToBottom = useCallback((smooth = true) => {
    if (messagesContainerRef.current) {
      const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      messagesContainerRef.current.scrollTo({
        top: messagesContainerRef.current.scrollHeight,
        behavior: smooth && !prefersReduced ? 'smooth' : 'auto',
      });
    }
  }, []);

  useEffect(() => {
    const onConnect = () => setIsConnected(true);
    const onDisconnect = () => setIsConnected(false);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, []);

  useEffect(() => {
    if (!conversationId) return undefined;
    let active = true;

    async function loadData() {
      setLoading(true);
      setError(null);
      try {
        const [convRes, msgRes] = await Promise.all([
          api.get(`/conversations/${conversationId}`),
          api.get(`/conversations/${conversationId}/messages?auto_read=true&limit=100`),
        ]);

        if (active) {
          setConversation(convRes.data.conversation);
          setMessages(msgRes.data.data || []);
          setLoading(false);
          setTimeout(() => scrollToBottom(false), 50);
        }

        await joinConversation(conversationId);
        await markSocketRead(conversationId);
        if (onMessageSent) onMessageSent();
      } catch (err) {
        if (active) {
          setError(err.response?.data?.error || 'Gagal memuat pesan percakapan');
          setLoading(false);
        }
      }
    }

    loadData();

    return () => {
      active = false;
      leaveConversation(conversationId);
    };
  }, [conversationId, currentUserId, scrollToBottom, onMessageSent]);

  useEffect(() => {
    if (!conversationId) return undefined;

    const handleNewMessage = (payload) => {
      const incoming = payload?.message || payload;
      if (!incoming) return;

      const convId = parseInt(payload?.conversationId || incoming.conversation_id, 10);
      if (convId === parseInt(conversationId, 10)) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev;
          return [...prev, incoming];
        });

        setTimeout(() => scrollToBottom(true), 50);

        if (incoming.sender_id !== currentUserId) {
          markSocketRead(conversationId);
          api.put(`/conversations/${conversationId}/read`).catch(() => {});
          if (onMessageSent) onMessageSent();
        }
      }
    };

    const handleMessageRead = (payload) => {
      const convId = parseInt(payload?.conversationId, 10);
      if (convId === parseInt(conversationId, 10)) {
        setMessages((prev) =>
          prev.map((m) => (m.sender_id === currentUserId ? { ...m, is_read: true } : m))
        );
      }
    };

    socket.on('newMessage', handleNewMessage);
    socket.on('messageRead', handleMessageRead);

    return () => {
      socket.off('newMessage', handleNewMessage);
      socket.off('messageRead', handleMessageRead);
    };
  }, [conversationId, currentUserId, scrollToBottom, onMessageSent]);

  const groupedMessages = useMemo(() => {
    const items = [];
    let lastDateKey = null;
    for (const msg of messages) {
      const dateKey = getLocalDateKey(msg.created_at);
      if (dateKey !== 'unknown' && dateKey !== lastDateKey) {
        items.push({
          type: 'date',
          key: `date-${dateKey}`,
          label: formatDateDividerLabel(msg.created_at, todayRef),
        });
        lastDateKey = dateKey;
      }
      items.push({ type: 'message', key: `msg-${msg.id}`, message: msg });
    }
    return items;
  }, [messages, todayRef]);

  const handleSendMessage = async (e) => {
    e?.preventDefault();
    const text = inputContent.trim();
    if (!text || sending) return;

    setSending(true);
    setError(null);

    try {
      let createdMsg = null;

      if (socket.connected) {
        try {
          createdMsg = await sendSocketMessage(conversationId, text);
        } catch {
          createdMsg = null;
        }
      }

      if (!createdMsg) {
        const res = await api.post(`/conversations/${conversationId}/messages`, {
          content: text,
        });
        createdMsg = res.data?.message;
      }

      if (createdMsg) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === createdMsg.id)) return prev;
          return [...prev, createdMsg];
        });
        setInputContent('');
        setTimeout(() => scrollToBottom(true), 50);
        if (onMessageSent) onMessageSent();
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Gagal mengirim pesan');
    } finally {
      setSending(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  if (loading) {
    return (
      <div
        role="status"
        className="flex h-full flex-1 flex-col items-center justify-center bg-[var(--jk-cream-50)] p-8 text-[var(--jk-muted)]"
      >
        <span className="mb-2 h-7 w-7 animate-spin rounded-full border-2 border-[var(--jk-wood-500)] border-t-transparent" />
        <p className="text-xs font-medium">Memuat percakapan...</p>
      </div>
    );
  }

  if (error && !conversation) {
    return (
      <div className="flex h-full flex-1 flex-col items-center justify-center bg-[var(--jk-cream-50)] p-8 text-center">
        <FiAlertTriangle className="mb-2 h-9 w-9 text-[var(--jk-warn-text)]" aria-hidden="true" />
        <p className="text-sm font-bold text-[var(--jk-ink)]">{error}</p>
        {onBack && (
          <button type="button" onClick={onBack} className="jk-btn-outline mt-4 text-xs">
            Kembali ke Daftar
          </button>
        )}
      </div>
    );
  }

  const otherUser =
    conversation?.user1_id === currentUserId ? conversation?.user2 : conversation?.user1;

  const otherPhoto = otherUser?.photo_url ? getPhotoUrl(otherUser.photo_url) : null;
  const kosData = conversation?.kos;

  return (
    <div className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-[var(--jk-cream-50)]">
      {/* Header */}
      <div className="z-10 flex shrink-0 items-center justify-between gap-3 border-b border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Kembali ke daftar percakapan"
              className="-ml-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] text-[var(--jk-ink)] hover:bg-[var(--jk-cream-200)] md:hidden"
            >
              <FiChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
          )}

          <PeerAvatar src={otherPhoto} name={otherUser?.name} />

          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-[var(--jk-ink)]">
              {otherUser?.name || otherUser?.email || 'Pengguna'}
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <span className="rounded-[6px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-100)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--jk-sage-700)]">
                {otherUser?.role || 'pencari'}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--jk-muted)]">
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    isConnected ? 'bg-[var(--jk-sage-600)]' : 'bg-[var(--jk-warn-fill)]'
                  }`}
                />
                <span>{isConnected ? 'Terhubung' : 'Mode sinkronisasi'}</span>
              </span>
              {otherUser?.phone && (
                <span className="jk-tabular hidden truncate text-xs text-[var(--jk-muted)] lg:inline">
                  {otherUser.phone}
                </span>
              )}
            </div>
          </div>
        </div>

        {otherUser?.phone && (
          <a
            href={`https://wa.me/${otherUser.phone.replace(/^0/, '62').replace(/[^0-9]/g, '')}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-[10px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] px-3 py-1.5 text-xs font-bold text-[var(--jk-ink)] transition-colors hover:bg-[var(--jk-sage-200)]"
          >
            <FiMessageSquare className="h-3.5 w-3.5 text-[var(--jk-sage-700)]" aria-hidden="true" />
            <span className="hidden sm:inline">WhatsApp</span>
          </a>
        )}
      </div>

      {/* Kos Context Banner */}
      {kosData && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--jk-sage-200)] bg-[var(--jk-sage-50)] px-4 py-2 sm:px-5">
          <div className="flex min-w-0 items-center gap-2 text-xs">
            <FiHome className="h-4 w-4 shrink-0 text-[var(--jk-sage-700)]" aria-hidden="true" />
            <div className="truncate">
              <span className="mr-1 text-[var(--jk-muted)]">Terkait:</span>
              <strong className="font-bold text-[var(--jk-ink)]">{kosData.name}</strong>
              {kosData.address && (
                <span className="ml-1 hidden truncate text-[var(--jk-muted)] sm:inline">
                  ({kosData.address})
                </span>
              )}
            </div>
          </div>
          <Link
            to={`/kos/${kosData.id}`}
            className="inline-flex min-h-8 shrink-0 items-center gap-0.5 text-xs font-bold text-[var(--jk-wood-500)] underline-offset-4 hover:text-[var(--jk-wood-600)] hover:underline"
          >
            <span>Lihat Kos</span>
            <FiChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}

      {/* Messages Area */}
      <div ref={messagesContainerRef} className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-4 py-4 sm:px-6">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <FiMessageCircle
              className="mb-2 h-10 w-10 text-[var(--jk-sage-600)]"
              aria-hidden="true"
            />
            <p className="text-sm font-bold text-[var(--jk-ink)]">Belum ada pesan</p>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-[var(--jk-muted)]">
              Kirim pesan pertama untuk menanyakan ketersediaan kamar, fasilitas, atau jadwal survei lokasi.
            </p>
          </div>
        ) : (
          groupedMessages.map((item) =>
            item.type === 'date' ? (
              <div key={item.key} className="my-3 flex items-center justify-center">
                <span className="rounded-full border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] px-3 py-1 text-[11px] font-semibold text-[var(--jk-muted)]">
                  {item.label}
                </span>
              </div>
            ) : (
              <MessageBubble
                key={item.key}
                message={item.message}
                isOwn={item.message.sender_id === currentUserId}
              />
            )
          )
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between border-t border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] px-4 py-2 text-xs font-medium text-[var(--jk-danger-text)]"
        >
          <span className="flex items-center gap-1.5">
            <FiAlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Tutup pesan error"
            className="ml-2 flex h-7 w-7 items-center justify-center rounded-full hover:bg-black/5"
          >
            <FiX className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Input Footer */}
      <form
        onSubmit={handleSendMessage}
        className="shrink-0 border-t border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] px-4 py-3 sm:px-5"
      >
        <div className="flex items-center gap-2.5">
          <label htmlFor={inputId} className="sr-only">
            Tulis pesan percakapan
          </label>
          <input
            id={inputId}
            ref={inputRef}
            type="text"
            value={inputContent}
            onChange={(e) => setInputContent(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={sending}
            placeholder="Ketik pesan Anda... (tekan Enter untuk mengirim)"
            className="min-h-11 flex-1 rounded-[11px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2 text-xs text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)] focus:border-[var(--jk-sage-600)] disabled:opacity-60 sm:text-sm"
          />
          <button
            type="submit"
            disabled={!inputContent.trim() || sending}
            aria-label="Kirim pesan"
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[11px] bg-[var(--jk-wood-500)] text-white transition-colors hover:bg-[var(--jk-wood-600)] disabled:bg-[var(--jk-cream-200)] disabled:text-[var(--jk-muted)]"
          >
            <FiSend className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
  );
}
