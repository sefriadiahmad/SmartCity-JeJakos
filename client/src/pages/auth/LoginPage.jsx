import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { FiAlertTriangle, FiArrowLeft, FiEye, FiEyeOff } from 'react-icons/fi';
import useAuth from '../../hooks/useAuth';
import { JK_MOTION } from '../../lib/gsap';
import heroJambi from '../../assets/hero-jambi.jpg';

const googleLoginUrl = `${(import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api$/, '')}/api/auth/google`;

function GoogleIcon() {
  return (
    <svg aria-hidden="true" className="h-5 w-5 shrink-0" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5a4.7 4.7 0 0 1-2 3.1v2.5h3.2c1.9-1.8 3.1-4.3 3.1-7.4Z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.7 0 5-.9 6.7-2.4l-3.2-2.5c-.9.6-2 .9-3.5.9-2.6 0-4.8-1.7-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z"
      />
      <path
        fill="#FBBC05"
        d="M6.4 13.9A6 6 0 0 1 6.1 12c0-.7.1-1.3.3-1.9V7.5H3.1A10 10 0 0 0 2 12c0 1.6.4 3.1 1.1 4.5l3.3-2.6Z"
      />
      <path
        fill="#EA4335"
        d="M12 6c1.5 0 2.9.5 3.9 1.5l2.9-2.9C17 3 14.7 2 12 2a10 10 0 0 0-8.9 5.5l3.3 2.6C7.2 7.7 9.4 6 12 6Z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login } = useAuth();
  const shouldReduceMotion = useReducedMotion();

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(() =>
    searchParams.get('error') === 'account-disabled'
      ? 'Akun Anda telah dinonaktifkan oleh admin.'
      : searchParams.get('error') === 'google-callback'
        ? 'Login Google gagal diproses oleh server. Periksa log backend untuk detailnya.'
        : searchParams.get('error')
          ? 'Login Google gagal. Coba lagi atau gunakan email.'
          : ''
  );

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!formData.email || !formData.password) {
      setError('Email dan kata sandi wajib diisi.');
      return;
    }
    setLoading(true);
    try {
      const data = await login(formData.email, formData.password);
      navigate(
        data.user?.role === 'admin'
          ? '/admin/dashboard'
          : data.user?.role === 'pemilik'
            ? '/dashboard'
            : '/bookings'
      );
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.errors?.[0]?.msg ||
          'Email atau kata sandi tidak sesuai.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-1 bg-[var(--jk-cream-50)]">
      {/* Primary form column (renders first on mobile, left 55% on desktop) */}
      <section className="flex flex-1 flex-col justify-between px-5 py-8 sm:px-10 lg:w-[55%] lg:flex-none lg:px-14">
        <div className="mx-auto flex w-full max-w-md items-center justify-between">
          <Link to="/" className="inline-flex min-h-11 items-center gap-2.5 rounded-[10px]">
            <img
              src="/logo_jejakos.png"
              alt="JeJakos"
              width={36}
              height={36}
              className="h-9 w-9 rounded-[10px] object-contain"
            />
            <span className="jk-display text-lg font-semibold text-[var(--jk-ink)]">JeJakos</span>
          </Link>
          <Link
            to="/kos"
            className="inline-flex min-h-11 items-center rounded-[10px] px-2 text-xs font-bold text-[var(--jk-sage-600)] underline-offset-4 hover:underline"
          >
            Lihat Daftar Kos
          </Link>
        </div>

        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: shouldReduceMotion ? 0 : JK_MOTION.durationStandard,
            ease: JK_MOTION.easeStandard,
          }}
          className="mx-auto my-8 w-full max-w-md"
        >
          <div className="mb-7">
            <Link
              to="/"
              className="mb-4 inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] px-3 py-1.5 text-xs font-bold text-[var(--jk-ink)] transition-colors hover:border-[var(--jk-sage-border)] hover:bg-[var(--jk-sage-50)]"
            >
              <FiArrowLeft className="h-3.5 w-3.5 text-[var(--jk-wood-500)]" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>
            <h1 className="jk-display text-3xl font-semibold leading-tight text-[var(--jk-ink)] sm:text-4xl">
              Masuk ke akun JeJakos.
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--jk-muted)]">
              Kelola pemesanan kamar, tagihan bulanan, dan percakapan dengan pemilik kos dari satu tempat.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-[12px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-3.5 text-sm font-medium text-[var(--jk-danger-text)]"
            >
              <FiAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <a href={googleLoginUrl} className="jk-btn-outline w-full text-sm">
            <GoogleIcon />
            <span>Masuk dengan Google</span>
          </a>

          <div className="my-6 flex items-center gap-3 text-xs font-semibold text-[var(--jk-muted)]">
            <span className="h-px flex-1 bg-[var(--jk-cream-300)]" aria-hidden="true" />
            <span>atau gunakan email</span>
            <span className="h-px flex-1 bg-[var(--jk-cream-300)]" aria-hidden="true" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
              >
                Alamat email
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={formData.email}
                onChange={handleChange}
                placeholder="nama@email.com"
                className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2.5 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
              />
            </div>

            <div>
              <label
                htmlFor="login-pass"
                className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
              >
                Kata sandi
              </label>
              <div className="relative">
                <input
                  id="login-pass"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Masukkan kata sandi"
                  className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] py-2.5 pl-3.5 pr-12 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-[10px] text-[var(--jk-muted)] hover:text-[var(--jk-ink)]"
                >
                  {showPassword ? (
                    <FiEyeOff className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <FiEye className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="jk-btn-primary mt-2 w-full text-sm"
            >
              {loading ? 'Memeriksa kredensial...' : 'Masuk'}
            </button>
          </form>

          <p className="mt-7 text-center text-sm text-[var(--jk-ink-body)]">
            Belum memiliki akun?{' '}
            <Link
              to="/register"
              className="font-bold text-[var(--jk-wood-500)] underline-offset-4 hover:text-[var(--jk-wood-600)] hover:underline"
            >
              Daftar sekarang
            </Link>
          </p>
        </motion.div>

        <div className="mx-auto w-full max-w-md space-y-0.5 text-xs leading-relaxed text-[var(--jk-muted)]">
          <p>© 2026 JeJakos. Seluruh hak cipta dilindungi.</p>
          <p>
            Platform web pencarian hunian sewa kos oleh{' '}
            <a
              href="https://www.sefriadiahmad.site/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--jk-wood-500)] underline-offset-4 hover:text-[var(--jk-wood-600)] hover:underline"
            >
              sefriadiahmad.site
            </a>
          </p>
        </div>
      </section>

      {/* Desktop contextual framed panel in Sage-100 with guaranteed scrim contrast */}
      <aside className="hidden w-[45%] bg-[var(--jk-sage-100)] p-6 lg:flex lg:flex-col">
        <div className="relative flex flex-1 flex-col justify-end overflow-hidden rounded-[18px] border-2 border-[var(--jk-wood-400)]/65 bg-[var(--jk-sage-900)]">
          <img
            src={heroJambi}
            alt="Hunian kos bernuansa tropis di Provinsi Jambi"
            width={1200}
            height={900}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#1F2D1A]/95 via-[#1F2D1A]/60 to-[#1F2D1A]/15"
          />
          <div className="relative z-10 space-y-3 p-8 xl:p-10">
            <p className="text-xs font-bold text-[var(--jk-wood-200)]">JeJakos Jambi</p>
            <p className="jk-display max-w-md text-3xl font-semibold leading-snug text-[var(--jk-cream-50)]">
              Cari kos lebih tenang, pesan kamar tanpa menebak.
            </p>
            <p className="max-w-sm text-sm leading-relaxed text-[var(--jk-sage-200)]">
              Simpan percakapan dengan pemilik, pantau status sewa, dan bayar tagihan tepat waktu dalam satu akun.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}
