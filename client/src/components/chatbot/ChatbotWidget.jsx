import { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  FiMessageCircle,
  FiRefreshCw,
  FiSend,
  FiX,
  FiAlertTriangle,
} from 'react-icons/fi';
import useAuth from '../../hooks/useAuth';
import api from '../../services/api';
import { JK_MOTION } from '../../lib/gsap';
import ChatbotMessage from './ChatbotMessage';

const QUICK_PROMPTS = [
  'Kos dekat UNJA Mendalo',
  'Kos putri ada WiFi & AC',
  'Kos dekat UIN STS',
  'Kos murah budget 600rb',
];

const INITIAL_GREETING = {
  id: 'init-greeting',
  role: 'assistant',
  content:
    'Halo! Saya Asisten Virtual JeJakos.\nSaya siap membantu Anda menemukan kos di Provinsi Jambi berdasarkan data yang tersedia di platform. Mau cari kos putra, putri, atau campur? Di area kampus mana dan berapa perkiraan anggaran Anda?',
  timestamp: 'Baru saja',
  kos: [],
};

function getNowTimeString() {
  return new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function createUniqueId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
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
  const [messages, setMessages] = useState([INITIAL_GREETING]);
  const [loading, setLoading] = useState(false);
  const [quota, setQuota] = useState(null);
  const [sessionId, setSessionId] = useState(() => {
    return sessionStorage.getItem('jejakos_chat_session') || createUniqueId('ses');
  });
  const [errorMsg, setErrorMsg] = useState(null);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const launcherRef = useRef(null);

  useEffect(() => {
    sessionStorage.setItem('jejakos_chat_session', sessionId);
  }, [sessionId]);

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
    const newSession = createUniqueId('ses');
    setSessionId(newSession);
    setMessages([INITIAL_GREETING]);
    setErrorMsg(null);
  };

  const handleSendMessage = async (textToSend) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || loading) return;

    if (!user) {
      setErrorMsg('Silakan masuk ke akun JeJakos Anda untuk mulai berkonsultasi.');
      return;
    }

    setErrorMsg(null);
    setInputMessage('');

    const nowStr = getNowTimeString();
    const userMsg = {
      id: createUniqueId('usr'),
      role: 'user',
      content: text,
      timestamp: nowStr,
    };

    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setLoading(true);

    try {
      const historyPayload = newHistory
        .filter((m) => m.id !== 'init-greeting')
        .slice(-5)
        .map((m) => ({
          role: m.role,
          content: m.content,
        }));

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
      } = res.data;

      if (daily_usage) {
        setQuota(daily_usage);
      }

      const botMsg = {
        id: createUniqueId('bot'),
        role: 'assistant',
        content: replyText,
        kos: Array.isArray(kos) ? kos : [],
        fallback_applied: !!fallback_applied,
        fallback_reason: fallback_reason || null,
        timestamp: getNowTimeString(),
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      const errResponse = err.response?.data;
      if (err.response?.status === 429) {
        setErrorMsg('Batas 20 pesan harian chatbot Anda telah tercapai.');
        setQuota({ used: 20, limit: 20, remaining: 0 });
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
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--jk-sage-700)] text-[var(--jk-cream-50)]">
                  <FiMessageCircle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold leading-tight text-[var(--jk-cream-50)]">
                    Tanya JeJakos
                  </h2>
                  <p className="truncate text-[11px] leading-tight text-[var(--jk-sage-200)]">
                    Asisten pencarian kos Jambi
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

            {/* Quota banner */}
            {user && quota && (
              <div className="flex items-center justify-between border-b border-[var(--jk-sage-200)] bg-[var(--jk-sage-50)] px-4 py-1.5 text-xs text-[var(--jk-sage-700)]">
                <span>Kuota hari ini</span>
                <span className="jk-tabular font-bold">
                  {quota.remaining} / {quota.limit} pesan tersisa
                </span>
              </div>
            )}

            {/* Messages scroll canvas */}
            <div className="flex-1 space-y-3 overflow-y-auto bg-[var(--jk-cream-50)] p-4">
              {messages.map((msg) => (
                <ChatbotMessage
                  key={msg.id}
                  message={msg}
                  onPromptSelect={handleSendMessage}
                />
              ))}

              {/* Quick suggestion prompts */}
              {messages.length === 1 && (
                <div className="space-y-2 pb-1 pt-2">
                  <span className="block px-0.5 text-xs font-bold text-[var(--jk-muted)]">
                    Contoh pencarian cepat
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_PROMPTS.map((promptText) => (
                      <button
                        key={promptText}
                        type="button"
                        onClick={() => handleSendMessage(promptText)}
                        className="min-h-10 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] px-3 py-1.5 text-left text-xs font-semibold text-[var(--jk-ink)] hover:border-[var(--jk-sage-border)] hover:bg-[var(--jk-sage-50)]"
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
                  <span>Mencari data kos di database JeJakos...</span>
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
                    {!user && (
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

            {/* Guest login callout */}
            {!user && (
              <div className="flex items-center justify-between gap-3 border-t border-[var(--jk-cream-300)] bg-[var(--jk-warn-bg)] px-4 py-2.5 text-xs text-[var(--jk-warn-text)]">
                <span className="font-medium">Masuk untuk mengirim pesan ke Tanya JeJakos</span>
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
                  disabled={loading || !user}
                  placeholder={
                    !user
                      ? 'Masuk akun terlebih dahulu...'
                      : 'Tulis kriteria (contoh: kos putri dekat UNJA < 700rb)'
                  }
                  className="min-h-11 flex-1 rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2 text-xs text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)] disabled:opacity-60 sm:text-sm"
                />
                <button
                  type="submit"
                  disabled={!inputMessage.trim() || loading || !user}
                  aria-label="Kirim pesan"
                  className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[10px] bg-[var(--jk-wood-500)] text-white hover:bg-[var(--jk-wood-600)] disabled:bg-[var(--jk-cream-200)] disabled:text-[var(--jk-muted)]"
                >
                  <FiSend className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-1.5 text-center text-[11px] text-[var(--jk-muted)]">
                Rekomendasi berdasarkan data resmi database JeJakos
              </p>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
