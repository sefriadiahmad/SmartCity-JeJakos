import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { FiAlertTriangle, FiArrowLeft, FiCheckCircle, FiEye, FiEyeOff, FiInfo } from 'react-icons/fi';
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

export default function RegisterPage() {
  const { register } = useAuth();
  const [searchParams] = useSearchParams();
  const shouldReduceMotion = useReducedMotion();

  const isOwnerIntent = searchParams.get('role') === 'pemilik';

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [successInfo, setSuccessInfo] = useState(null);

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
    if (formData.password.length < 8) {
      setError('Kata sandi minimal 8 karakter.');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    if (!agreed) {
      setError('Anda harus menyetujui syarat dan kebijakan privasi.');
      return;
    }
    setLoading(true);
    try {
      const data = await register({ ...formData, role: 'pencari' });
      setSuccessInfo({ message: data.message || 'Registrasi berhasil.', email: formData.email });
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.errors?.[0]?.msg ||
          'Gagal melakukan pendaftaran. Silakan coba lagi.'
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2.5 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]';

  return (
    <div className="flex min-h-dvh flex-1 bg-[var(--jk-cream-50)]">
      {/* Primary form column */}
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
            to="/login"
            className="inline-flex min-h-11 items-center rounded-[10px] px-2 text-xs font-bold text-[var(--jk-sage-600)] underline-offset-4 hover:underline"
          >
            Sudah punya akun? Masuk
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
          {successInfo ? (
            <div className="space-y-4 rounded-[18px] border border-[var(--jk-sage-border)] bg-[var(--jk-success-bg)] p-6 text-[var(--jk-ink)] sm:p-8">
              <FiCheckCircle
                className="h-8 w-8 text-[var(--jk-success-text)]"
                aria-hidden="true"
              />
              <h1 className="jk-display text-2xl font-semibold text-[var(--jk-success-text)]">
                Registrasi berhasil
              </h1>
              <p className="text-sm leading-relaxed text-[var(--jk-ink-body)]">
                Akun untuk <strong>{successInfo.email}</strong> sudah aktif. Verifikasi email tidak diperlukan untuk mulai masuk.
                {isOwnerIntent &&
                  ' Setelah masuk, buka halaman Profil untuk mengajukan kemitraan pemilik kos.'}
              </p>
              <Link to="/login" className="jk-btn-primary w-full text-sm">
                Masuk ke Akun
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <Link
                  to="/"
                  className="mb-4 inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] px-3 py-1.5 text-xs font-bold text-[var(--jk-ink)] transition-colors hover:border-[var(--jk-sage-border)] hover:bg-[var(--jk-sage-50)]"
                >
                  <FiArrowLeft className="h-3.5 w-3.5 text-[var(--jk-wood-500)]" aria-hidden="true" />
                  <span>Kembali ke Beranda</span>
                </Link>
                <h1 className="jk-display text-3xl font-semibold leading-tight text-[var(--jk-ink)] sm:text-4xl">
                  Buat akun JeJakos.
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[var(--jk-muted)]">
                  Daftar gratis untuk mulai memesan kamar, berkonsultasi dengan asisten, dan menghubungi pemilik kos.
                </p>
              </div>

              {isOwnerIntent && (
                <div className="mb-5 flex items-start gap-2.5 rounded-[12px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-3.5 text-xs leading-relaxed text-[var(--jk-ink)]">
                  <FiInfo
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--jk-sage-700)]"
                    aria-hidden="true"
                  />
                  <span>
                    <strong>Untuk calon pemilik kos:</strong> buat akun terlebih dahulu di sini, lalu ajukan kemitraan pemilik melalui halaman Profil setelah masuk.
                  </span>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2.5 rounded-[12px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-3.5 text-sm font-medium text-[var(--jk-danger-text)]"
                >
                  <FiAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <a href={googleLoginUrl} className="jk-btn-outline w-full text-sm">
                <GoogleIcon />
                <span>Daftar dengan Google</span>
              </a>

              <div className="my-5 flex items-center gap-3 text-xs font-semibold text-[var(--jk-muted)]">
                <span className="h-px flex-1 bg-[var(--jk-cream-300)]" aria-hidden="true" />
                <span>atau daftar dengan email</span>
                <span className="h-px flex-1 bg-[var(--jk-cream-300)]" aria-hidden="true" />
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="reg-name"
                    className="mb-1 block text-xs font-bold text-[var(--jk-ink)]"
                  >
                    Nama lengkap
                  </label>
                  <input
                    id="reg-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Masukkan nama Anda"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="mb-1 block text-xs font-bold text-[var(--jk-ink)]"
                  >
                    Alamat email
                  </label>
                  <input
                    id="reg-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="nama@email.com"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-phone"
                    className="mb-1 block text-xs font-bold text-[var(--jk-ink)]"
                  >
                    Nomor WhatsApp (opsional)
                  </label>
                  <input
                    id="reg-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="08xxxxxxxxxx"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-pass"
                    className="mb-1 block text-xs font-bold text-[var(--jk-ink)]"
                  >
                    Kata sandi
                  </label>
                  <div className="relative">
                    <input
                      id="reg-pass"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="Minimal 8 karakter"
                      className={`${inputClass} pr-12`}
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

                <div>
                  <label
                    htmlFor="reg-confirm"
                    className="mb-1 block text-xs font-bold text-[var(--jk-ink)]"
                  >
                    Konfirmasi kata sandi
                  </label>
                  <div className="relative">
                    <input
                      id="reg-confirm"
                      name="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      placeholder="Ulangi kata sandi"
                      className={`${inputClass} pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((visible) => !visible)}
                      aria-label={
                        showConfirmPassword
                          ? 'Sembunyikan konfirmasi kata sandi'
                          : 'Tampilkan konfirmasi kata sandi'
                      }
                      className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-[10px] text-[var(--jk-muted)] hover:text-[var(--jk-ink)]"
                    >
                      {showConfirmPassword ? (
                        <FiEyeOff className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <FiEye className="h-5 w-5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <label className="flex min-h-11 items-start gap-2.5 pt-1 text-xs leading-relaxed text-[var(--jk-ink-body)]">
                  <input
                    id="reg-consent"
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[var(--jk-wood-500)]"
                  />
                  <span>Saya menyetujui Ketentuan Layanan dan Kebijakan Privasi JeJakos.</span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="jk-btn-primary w-full text-sm"
                >
                  {loading ? 'Mendaftarkan akun...' : 'Buat Akun Pencari'}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-[var(--jk-ink-body)]">
                Sudah memiliki akun?{' '}
                <Link
                  to="/login"
                  className="font-bold text-[var(--jk-wood-500)] underline-offset-4 hover:text-[var(--jk-wood-600)] hover:underline"
                >
                  Masuk di sini
                </Link>
              </p>
            </>
          )}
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

      {/* Desktop contextual framed panel */}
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
            <p className="text-xs font-bold text-[var(--jk-wood-200)]">Mulai di JeJakos</p>
            <p className="jk-display max-w-md text-3xl font-semibold leading-snug text-[var(--jk-cream-50)]">
              Satu akun untuk menemukan hunian yang tepat di Jambi.
            </p>
            <p className="max-w-sm text-sm leading-relaxed text-[var(--jk-sage-200)]">
              Punya properti kos? Ajukan kemitraan pemilik dari halaman profil setelah Anda masuk.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}
