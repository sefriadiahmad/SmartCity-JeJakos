import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { FiAlertTriangle, FiCheck, FiMail } from 'react-icons/fi';
import api from '../../services/api';
import { JK_MOTION } from '../../lib/gsap';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const shouldReduceMotion = useReducedMotion();
  const urlToken = searchParams.get('token') || '';

  const [token, setToken] = useState(urlToken);
  const [status, setStatus] = useState(() => (urlToken ? 'verifying' : 'idle'));
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!urlToken) return;

    let ignore = false;
    api
      .post('/auth/verify-email', { token: urlToken.trim() })
      .then((res) => {
        if (ignore) return;
        setStatus('success');
        setMessage(res.data.message || 'Email Anda berhasil diverifikasi!');

        const stored = localStorage.getItem('user');
        if (stored) {
          try {
            const user = JSON.parse(stored);
            user.is_verified = true;
            localStorage.setItem('user', JSON.stringify(user));
          } catch {
            // ignore parsing error
          }
        }
      })
      .catch((err) => {
        if (ignore) return;
        setStatus('error');
        setMessage(
          err.response?.data?.error ||
            'Verifikasi email gagal. Token mungkin tidak valid atau sudah kedaluwarsa.'
        );
      });

    return () => {
      ignore = true;
    };
  }, [urlToken]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const t = token.trim();
    if (!t) {
      setStatus('error');
      setMessage('Token verifikasi tidak boleh kosong.');
      return;
    }

    setStatus('verifying');
    setMessage('');

    try {
      const res = await api.post('/auth/verify-email', { token: t });
      setStatus('success');
      setMessage(res.data.message || 'Email Anda berhasil diverifikasi!');

      const stored = localStorage.getItem('user');
      if (stored) {
        try {
          const user = JSON.parse(stored);
          user.is_verified = true;
          localStorage.setItem('user', JSON.stringify(user));
        } catch {
          // ignore parsing error
        }
      }
    } catch (err) {
      setStatus('error');
      setMessage(
        err.response?.data?.error ||
          'Verifikasi email gagal. Token mungkin tidak valid atau sudah kedaluwarsa.'
      );
    }
  };

  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-[var(--jk-cream-50)] px-4 py-12 sm:px-6 lg:px-8">
      <Link
        to="/"
        className="mb-6 inline-flex min-h-11 items-center gap-2.5 rounded-[10px] px-2"
      >
        <img
          src="/logo_jejakos.png"
          alt="JeJakos"
          width={36}
          height={36}
          className="h-9 w-9 rounded-[10px] object-contain"
        />
        <span className="jk-display text-lg font-semibold text-[var(--jk-ink)]">JeJakos</span>
      </Link>

      <div className="w-full max-w-md rounded-[18px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-6 shadow-[var(--jk-shadow-lift)] sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-[12px] border border-[var(--jk-sage-border)] bg-[var(--jk-cream-50)] text-[var(--jk-sage-600)]">
            <FiMail className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="jk-display text-2xl font-semibold text-[var(--jk-ink)]">
            Verifikasi Email
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--jk-ink-body)]">
            Konfirmasikan alamat email Anda untuk mengaktifkan akun JeJakos.
          </p>
        </div>

        <AnimatePresence mode="wait">
          {status === 'verifying' && (
            <motion.div
              key="verify-loading"
              role="status"
              aria-live="polite"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: shouldReduceMotion ? 0 : JK_MOTION.durationFast }}
              className="rounded-[14px] bg-[var(--jk-cream-50)] py-8 text-center"
            >
              <span
                className="mb-3 inline-block h-7 w-7 animate-spin rounded-full border-[3px] border-[var(--jk-wood-500)] border-t-transparent"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-[var(--jk-ink)]">
                Sedang memverifikasi email Anda...
              </p>
            </motion.div>
          )}

          {status === 'success' && (
            <motion.div
              key="verify-success"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: shouldReduceMotion ? 0 : JK_MOTION.durationFast }}
              className="space-y-4 rounded-[14px] border border-[var(--jk-sage-border)] bg-[var(--jk-success-bg)] p-5 text-center"
            >
              <span className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--jk-sage-600)] text-white">
                <FiCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="jk-display text-xl font-semibold text-[var(--jk-success-text)]">
                Verifikasi Berhasil!
              </h2>
              <p className="text-sm leading-relaxed text-[var(--jk-ink-body)]">{message}</p>
              <Link to="/login" className="jk-btn-primary w-full text-sm">
                Masuk ke Akun Anda
              </Link>
            </motion.div>
          )}

          {(status === 'idle' || status === 'error') && (
            <motion.form
              key="verify-form"
              onSubmit={handleSubmit}
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: shouldReduceMotion ? 0 : JK_MOTION.durationFast }}
              className="space-y-4"
            >
              {status === 'error' && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-[12px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-3.5 text-sm font-medium text-[var(--jk-danger-text)]"
                >
                  <FiAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{message}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="verify-token"
                  className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
                >
                  Token verifikasi
                </label>
                <textarea
                  id="verify-token"
                  rows={3}
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Tempel token verifikasi dari email Anda di sini..."
                  className="w-full rounded-[10px] border border-[var(--jk-sage-border)] bg-[var(--jk-cream-50)] px-3 py-2.5 font-mono text-xs text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
                />
              </div>

              <button type="submit" className="jk-btn-primary w-full text-sm">
                Verifikasi Sekarang
              </button>
            </motion.form>
          )}
        </AnimatePresence>

        <div className="mt-6 text-center text-xs">
          <Link
            to="/"
            className="inline-flex min-h-10 items-center font-bold text-[var(--jk-wood-600)] underline-offset-4 hover:underline"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
