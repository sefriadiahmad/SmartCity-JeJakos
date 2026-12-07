import { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  FiMessageCircle,
  FiRefreshCw,
  FiSend,
  FiX,
  FiAlertTriangle,
  FiUserCheck,
} from 'react-icons/fi';
import useAuth from '../../hooks/useAuth';
import api from '../../services/api';
import { JK_MOTION } from '../../lib/gsap';
import ChatbotMessage from './ChatbotMessage';

const DEFAULT_QUICK_PROMPTS = [
  'Kos dekat UNJA Mendalo',
  'Kos putri ada WiFi & AC',
  'Kos dekat UIN STS',
  'Kos murah budget 600rb',
];

const GUEST_SESSION_KEY = 'jejakos_chat_session';
const GUEST_MESSAGES_KEY = 'jejakos_guest_chat_messages';
const GUEST_DAILY_LIMIT = 5;
const USER_DAILY_LIMIT = 20;

const DEFAULT_GUEST_GREETING =
  'Halo! Saya Asisten Virtual JeJakos.\nAnda bisa langsung menanyakan rekomendasi kos di Provinsi Jambi tanpa perlu masuk akun. Mau cari kos putra, putri, atau campur? Di area kampus mana dan berapa perkiraan anggaran Anda?';

function getDisplayName(fullName) {
  if (!fullName || typeof fullName !== 'string') return null;
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  if (/^(pak|bapak|ibu|bu|mas|mbak|kak|bang|dr\.?|h\.?|hj\.?)$/i.test(words[0]) && words[1]) {
    return `${words[0]} ${words[1]}`;
  }
  return words[0];
}

function buildGreetingMessage(content) {
  return {
    id: 'init-greeting',
    role: 'assistant',
    content: content || DEFAULT_GUEST_GREETING,
    timestamp: 'Baru saja',
    kos: [],
  };
}

function getFallbackUserGreeting(user) {
  const displayName = getDisplayName(user?.name);
  if (!displayName) return DEFAULT_GUEST_GREETING;
  return `Halo, ${displayName}! Saya Asisten Personal JeJakos.\nCeritakan kos yang Anda cari di Provinsi Jambi agar rekomendasi disesuaikan dengan preferensi dan riwayat akun Anda.`;
}

function getNowTimeString() {
  return new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatLogTimestamp(dateStr) {
  if (!dateStr) return '';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function createUniqueId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function loadStoredGuestMessages() {
  try {
    const raw = sessionStorage.getItem(GUEST_MESSAGES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function buildPreferenceHint(summary) {
  if (!summary) return null;
  const parts = [];
  if (summary.type) parts.push(`Kos ${summary.type}`);
  if (summary.area) parts.push(summary.area);
  if (summary.typical_budget) {
    const k = Math.round(summary.typical_budget / 1000);
    parts.push(`~${k}rb`);
  }
  return parts.length > 0 ? parts.join(' • ') : null;
}

export default function ChatbotWidget({ defaultOpen = false }) {
  const { user } = useAuth();
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const isKosDetailRoute = /^\/kos\/[^/]+/.test(location.pathname);
  const isConversationsRoute = location.pathname.startsWith('/conversations');
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [fabSuppressed, setFabSuppressed] = useState(false);
  const [inputMessage, setInputMessage] = useState('');
  const [messages, setMessages] = useState(() => {
    if (!user) {
      const stored = loadStoredGuestMessages();
      if (stored) return stored;
      return [buildGreetingMessage(DEFAULT_GUEST_GREETING)];
    }
    return [buildGreetingMessage(getFallbackUserGreeting(user))];
  });
  const [quickPrompts, setQuickPrompts] = useState(DEFAULT_QUICK_PROMPTS);
  const [chatContext, setChatContext] = useState(null);
  const [contextLoading, setContextLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [quota, setQuota] = useState(null);
  const [sessionId, setSessionId] = useState(() => {
    return sessionStorage.getItem(GUEST_SESSION_KEY) || createUniqueId(user ? 'ses' : 'guest');
  });
  const [errorMsg, setErrorMsg] = useState(null);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const launcherRef = useRef(null);
  const prevUserIdRef = useRef(user?.id || null);
  const loadedIdentityRef = useRef(null);
  const manualResetRef = useRef(false);

  const userId = user?.id || null;
  const identityKey = userId ? `user:${userId}` : 'guest';
  const displayName = chatContext?.user?.display_name || getDisplayName(user?.name);
  const preferenceHint = buildPreferenceHint(chatContext?.preferences_summary);
  const isQuotaExhausted = Boolean(quota && quota.remaining <= 0);

  useEffect(() => {
    sessionStorage.setItem(GUEST_SESSION_KEY, sessionId);
  }, [sessionId]);

  // Persist guest conversation only in sessionStorage (no DB logs for guests)
  useEffect(() => {
    if (userId) return;
    try {
      if (messages.length > 1) {
        sessionStorage.setItem(GUEST_MESSAGES_KEY, JSON.stringify(messages.slice(-20)));
      } else {
        sessionStorage.removeItem(GUEST_MESSAGES_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [messages, userId]);

  // Cleanly reset widget state whenever authentication identity changes (guest <-> user or account switch)
  useEffect(() => {
    if (prevUserIdRef.current === userId) return;
    prevUserIdRef.current = userId;
    loadedIdentityRef.current = null;
    manualResetRef.current = false;
    setErrorMsg(null);
    setQuota(null);
    setChatContext(null);
    setQuickPrompts(DEFAULT_QUICK_PROMPTS);

    try {
      sessionStorage.removeItem(GUEST_MESSAGES_KEY);
    } catch {
      // Ignore storage errors
    }

    const nextSessionId = createUniqueId(userId ? 'ses' : 'guest');
    setSessionId(nextSessionId);
    setMessages([
      buildGreetingMessage(userId ? getFallbackUserGreeting(user) : DEFAULT_GUEST_GREETING),
    ]);
  }, [userId, user]);

  // Fetch chatbot context (guest quota or logged-in personalization) & restore saved history for logged-in user
  useEffect(() => {
    if (!isOpen) return;
    if (loadedIdentityRef.current === identityKey) return;

    let cancelled = false;
    loadedIdentityRef.current = identityKey;
    setContextLoading(true);

    const loadContextAndHistory = async () => {
      try {
        const shouldRestoreHistory = Boolean(userId) && !manualResetRef.current;
        const [ctxRes, histRes] = await Promise.all([
          api.get('/chatbot/context'),
          shouldRestoreHistory
            ? api.get('/chatbot/history', {
                params: { latest_session: 'true', limit: 10 },
              })
            : Promise.resolve(null),
        ]);

        if (cancelled) return;

        const ctxData = ctxRes?.data || null;
        if (ctxData) {
          setChatContext(ctxData);
          if (Array.isArray(ctxData.quick_prompts) && ctxData.quick_prompts.length > 0) {
            setQuickPrompts(ctxData.quick_prompts);
          }
          if (ctxData.daily_usage) {
            setQuota(ctxData.daily_usage);
          }
        }

        const greetingText =
          ctxData?.greeting || (userId ? getFallbackUserGreeting(user) : DEFAULT_GUEST_GREETING);

        const historyRows = histRes?.data?.data;
        if (userId && Array.isArray(historyRows) && historyRows.length > 0) {
          const restored = [buildGreetingMessage(greetingText)];
          for (const row of historyRows) {
            const timeLabel = formatLogTimestamp(row.created_at);
            restored.push({
              id: `hist-usr-${row.id}`,
              role: 'user',
              content: row.user_message,
              timestamp: timeLabel,
            });
            restored.push({
              id: `hist-bot-${row.id}`,
              role: 'assistant',
              content: row.bot_response,
              kos: Array.isArray(row.kos) ? row.kos : [],
              timestamp: timeLabel,
            });
          }
          setMessages(restored);
          if (histRes.data.session_id) {
            setSessionId(histRes.data.session_id);
          }
        } else {
          // Update greeting text while preserving any existing guest/session turns
          setMessages((prev) => {
            if (prev.length === 0) return [buildGreetingMessage(greetingText)];
            if (prev[0].id === 'init-greeting') {
              return [{ ...prev[0], content: greetingText }, ...prev.slice(1)];
            }
            return prev;
          });
        }
      } catch {
        // Keep graceful local defaults if context endpoint fails transiently
      } finally {
        if (!cancelled) {
          setContextLoading(false);
        }
      }
    };

    loadContextAndHistory();

    return () => {
      cancelled = true;
    };
  }, [isOpen, identityKey, userId, user]);

  useEffect(() => {
    const handleExternalOpen = (event) => {
      setIsOpen(true);
      const initialPrompt = event?.detail?.prompt;
      if (initialPrompt && typeof initialPrompt === 'string') {
        setInputMessage(initialPrompt);
      }
    };
    window.addEventListener('open-chatbot', handleExternalOpen);
    const handleFabVisibility = (event) => {
      setFabSuppressed(Boolean(event?.detail?.hidden));
    };
    window.addEventListener('jejakos-fab-visibility', handleFabVisibility);
    return () => {
      window.removeEventListener('open-chatbot', handleExternalOpen);
      window.removeEventListener('jejakos-fab-visibility', handleFabVisibility);
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({
        behavior: shouldReduceMotion ? 'auto' : 'smooth',
      });
    }
  }, [messages, loading, isOpen, shouldReduceMotion]);

  // Focus input on open and allow Escape dismiss with focus return (R-32)
  useEffect(() => {
    if (!isOpen) return;

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 120);

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsOpen(false);
        window.setTimeout(() => launcherRef.current?.focus(), 40);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleClose = () => {
    setIsOpen(false);
    window.setTimeout(() => launcherRef.current?.focus(), 40);
  };

  const handleResetSession = () => {
    manualResetRef.current = true;
    const newSession = createUniqueId(userId ? 'ses' : 'guest');
    setSessionId(newSession);
    if (!userId) {
      try {
        sessionStorage.removeItem(GUEST_MESSAGES_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    const greetingText =
      chatContext?.greeting || (userId ? getFallbackUserGreeting(user) : DEFAULT_GUEST_GREETING);
    setMessages([buildGreetingMessage(greetingText)]);
    setErrorMsg(null);
  };

  const handleSendMessage = async (textToSend) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || loading) return;

    if (isQuotaExhausted) {
      setErrorMsg(
        userId
          ? `Batas ${USER_DAILY_LIMIT} pesan harian chatbot Anda telah tercapai.`
          : `Batas ${GUEST_DAILY_LIMIT} pesan harian untuk tamu telah tercapai. Masuk ke akun JeJakos untuk kuota ${USER_DAILY_LIMIT} pesan/hari dan rekomendasi personal.`
      );
      return;
    }

    setErrorMsg(null);
    setInputMessage('');

    const historyPayload = messages
      .filter((m) => m.id !== 'init-greeting')
      .slice(-5)
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    const nowStr = getNowTimeString();
    const userMsg = {
      id: createUniqueId('usr'),
      role: 'user',
      content: text,
      timestamp: nowStr,
    };

    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await api.post('/chatbot/message', {
        message: text,
        session_id: sessionId,
        history: historyPayload,
      });

      const {
        message: replyText,
        kos = [],
        daily_usage,
        fallback_applied,
        fallback_reason,
        personalization_applied = [],
        session_id: returnedSessionId,
      } = res.data;

      if (daily_usage) {
        setQuota(daily_usage);
      }
      if (returnedSessionId && returnedSessionId !== sessionId) {
        setSessionId(returnedSessionId);
      }

      const botMsg = {
        id: createUniqueId('bot'),
        role: 'assistant',
        content: replyText,
        kos: Array.isArray(kos) ? kos : [],
        fallback_applied: !!fallback_applied,
        fallback_reason: fallback_reason || null,
        personalization_applied: Array.isArray(personalization_applied)
          ? personalization_applied
          : [],
        timestamp: getNowTimeString(),
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      const errResponse = err.response?.data;
      if (err.response?.status === 429) {
        const limitVal = errResponse?.limit || (userId ? USER_DAILY_LIMIT : GUEST_DAILY_LIMIT);
        setErrorMsg(
          errResponse?.error ||
            (userId
              ? `Batas ${limitVal} pesan harian chatbot Anda telah tercapai.`
              : `Batas ${limitVal} pesan harian untuk tamu telah tercapai. Masuk akun untuk kuota ${USER_DAILY_LIMIT} pesan/hari & personalisasi.`)
        );
        setQuota({ used: limitVal, limit: limitVal, remaining: 0 });
      } else {
        setErrorMsg(
          errResponse?.error || 'Gagal menghubungi asisten JeJakos. Silakan coba lagi.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    handleSendMessage();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <>
      {/* Floating launcher button without endless pulse loops (R-19); smart-hides over inline chatbot band */}
      <AnimatePresence>
        {!isOpen && !fabSuppressed && !isConversationsRoute && (
          <motion.button
            ref={launcherRef}
            key="chatbot-launcher"
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label="Buka Asisten Tanya JeJakos"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.94 }}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
            transition={shouldReduceMotion ? { duration: 0 } : JK_MOTION.spring}
            className={`fixed bottom-5 right-5 z-40 min-h-12 items-center gap-2.5 rounded-[14px] border border-[var(--jk-cream-50)]/20 bg-[var(--jk-wood-500)] px-4 py-3 text-sm font-bold text-white shadow-[var(--jk-shadow-overlay)] hover:bg-[var(--jk-wood-600)] sm:bottom-6 sm:right-6 ${
              isKosDetailRoute ? 'hidden lg:inline-flex' : 'inline-flex'
            }`}
          >
            <FiMessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Tanya JeJakos</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Chatbot panel overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.section
            key="chatbot-panel"
            role="dialog"
            aria-label="Asisten Tanya JeJakos"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.97 }}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { duration: 0.24, ease: JK_MOTION.easeStandard }
            }
            className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[var(--jk-cream-50)] text-[var(--jk-ink)] md:inset-auto md:bottom-6 md:right-6 md:h-[620px] md:w-[410px] md:rounded-[18px] md:border md:border-[var(--jk-sage-border)] md:shadow-[var(--jk-shadow-overlay)]"
          >
            {/* Header in solid deep sage */}
            <div className="flex shrink-0 items-center justify-between gap-3 bg-[var(--jk-sage-900)] px-4 py-3.5 text-[var(--jk-cream-50)]">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--jk-sage-700)] text-[var(--jk-cream-50)]">
                  <FiMessageCircle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold leading-tight text-[var(--jk-cream-50)]">
                    Tanya JeJakos
                  </h2>
                  <p className="truncate text-[11px] leading-tight text-[var(--jk-sage-200)]">
                    {userId && displayName
                      ? `Asisten personal untuk ${displayName}`
                      : 'Asisten pencarian kos Jambi'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleResetSession}
                  aria-label="Mulai percakapan baru"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] px-2.5 text-xs font-semibold text-[var(--jk-sage-200)] hover:bg-[var(--jk-sage-700)] hover:text-[var(--jk-cream-50)] focus-visible:outline-[var(--jk-cream-50)]"
                >
                  <FiRefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Baru</span>
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Tutup chatbot"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[10px] text-[var(--jk-sage-200)] hover:bg-[var(--jk-sage-700)] hover:text-[var(--jk-cream-50)] focus-visible:outline-[var(--jk-cream-50)]"
                >
                  <FiX className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Mode & Quota strip */}
            {userId ? (
              <div className="flex items-center justify-between gap-2 border-b border-[var(--jk-sage-200)] bg-[var(--jk-sage-50)] px-4 py-1.5 text-xs text-[var(--jk-sage-700)]">
                <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold">
                  <FiUserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {preferenceHint ? `Personal • ${preferenceHint}` : 'Mode Personal'}
                  </span>
                </span>
                {quota && (
                  <span className="jk-tabular shrink-0 font-bold">
                    {quota.remaining}/{quota.limit} pesan
                  </span>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 border-b border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] px-4 py-1.5 text-xs text-[var(--jk-ink-body)]">
                <span className="jk-tabular truncate font-medium">
                  Mode Tamu •{' '}
                  {quota
                    ? `${quota.remaining}/${quota.limit} pesan tersisa`
                    : `${GUEST_DAILY_LIMIT} pesan/hari`}
                </span>
                <Link
                  to="/login"
                  onClick={handleClose}
                  className="shrink-0 font-bold text-[var(--jk-wood-600)] underline underline-offset-2 hover:text-[var(--jk-ink)]"
                >
                  Masuk untuk personalisasi
                </Link>
              </div>
            )}

            {/* Messages scroll canvas */}
            <div className="flex-1 space-y-3 overflow-y-auto bg-[var(--jk-cream-50)] p-4">
              {contextLoading && messages.length === 1 && userId && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center gap-2 rounded-[10px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-50)] px-3 py-2 text-[11px] font-medium text-[var(--jk-sage-700)]"
                >
                  <span
                    className="h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-[var(--jk-sage-600)] border-t-transparent"
                    aria-hidden="true"
                  />
                  <span>Memuat preferensi dan riwayat percakapan Anda...</span>
                </div>
              )}

              {messages.map((msg) => (
                <ChatbotMessage
                  key={msg.id}
                  message={msg}
                  onPromptSelect={handleSendMessage}
                />
              ))}

              {/* Quick suggestion prompts */}
              {messages.length === 1 && !isQuotaExhausted && (
                <div className="space-y-2 pb-1 pt-2">
                  <span className="block px-0.5 text-xs font-bold text-[var(--jk-muted)]">
                    {userId ? 'Saran pencarian untuk Anda' : 'Contoh pencarian cepat'}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {quickPrompts.map((promptText) => (
                      <button
                        key={promptText}
                        type="button"
                        onClick={() => handleSendMessage(promptText)}
                        disabled={loading}
                        className="min-h-10 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] px-3 py-1.5 text-left text-xs font-semibold text-[var(--jk-ink)] hover:border-[var(--jk-sage-border)] hover:bg-[var(--jk-sage-50)] disabled:opacity-60"
                      >
                        {promptText}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Calm loading state without bouncing dots */}
              {loading && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center gap-2.5 rounded-[12px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-50)] px-3.5 py-2.5 text-xs font-semibold text-[var(--jk-sage-700)]"
                >
                  <span
                    className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-[var(--jk-sage-600)] border-t-transparent"
                    aria-hidden="true"
                  />
                  <span>
                    {userId
                      ? 'Menyesuaikan rekomendasi kos dari database JeJakos...'
                      : 'Mencari data kos di database JeJakos...'}
                  </span>
                </div>
              )}

              {/* Error alert */}
              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-[12px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-3 text-xs text-[var(--jk-danger-text)]"
                >
                  <FiAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div className="flex-1">
                    <p className="font-medium">{errorMsg}</p>
                    {!userId && (
                      <Link
                        to="/login"
                        onClick={handleClose}
                        className="mt-2 inline-block font-bold text-[var(--jk-wood-600)] underline underline-offset-4"
                      >
                        Masuk ke Akun Sekarang
                      </Link>
                    )}
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Guest quota exhausted prompt */}
            {!userId && isQuotaExhausted && (
              <div className="flex items-center justify-between gap-3 border-t border-[var(--jk-cream-300)] bg-[var(--jk-warn-bg)] px-4 py-2.5 text-xs text-[var(--jk-warn-text)]">
                <span className="font-medium">
                  Kuota tamu habis. Masuk untuk 20 pesan/hari & rekomendasi personal.
                </span>
                <Link
                  to="/login"
                  onClick={handleClose}
                  className="inline-flex min-h-9 shrink-0 items-center rounded-[10px] bg-[var(--jk-wood-500)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--jk-wood-600)]"
                >
                  Masuk
                </Link>
              </div>
            )}

            {/* Input footer */}
            <form
              onSubmit={handleSubmit}
              className="shrink-0 border-t border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-3"
            >
              <div className="flex items-center gap-2">
                <label htmlFor="chatbot-message-input" className="sr-only">
                  Tulis kriteria kos yang dicari
                </label>
                <input
                  id="chatbot-message-input"
                  ref={inputRef}
                  type="text"
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={loading || isQuotaExhausted}
                  placeholder={
                    isQuotaExhausted
                      ? !userId
                        ? 'Masuk akun untuk melanjutkan percakapan...'
                        : 'Batas pesan harian tercapai...'
                      : userId
                        ? 'Tulis kriteria kos atau minta rekomendasi personal...'
                        : 'Tulis kriteria (contoh: kos putri dekat UNJA < 700rb)'
                  }
                  className="min-h-11 flex-1 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2 text-xs text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)] disabled:opacity-60 sm:text-sm"
                />
                <button
                  type="submit"
                  disabled={!inputMessage.trim() || loading || isQuotaExhausted}
                  aria-label="Kirim pesan"
                  className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[10px] bg-[var(--jk-wood-500)] text-white hover:bg-[var(--jk-wood-600)] disabled:bg-[var(--jk-cream-200)] disabled:text-[var(--jk-muted)]"
                >
                  <FiSend className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-1.5 text-center text-[11px] text-[var(--jk-muted)]">
                {userId
                  ? 'Riwayat tersimpan & rekomendasi dipersonalisasi dari data resmi JeJakos'
                  : 'Rekomendasi berdasarkan data resmi database JeJakos • Bisa dipakai tanpa login'}
              </p>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
