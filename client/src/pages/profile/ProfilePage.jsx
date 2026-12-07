import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FiCheck,
  FiCheckCircle,
  FiClock,
  FiEye,
  FiEyeOff,
  FiHome,
  FiLogOut,
  FiShield,
  FiSlash,
} from 'react-icons/fi';
import AnimatedModal from '../../components/common/AnimatedModal';
import useAuth from '../../hooks/useAuth';
import api from '../../services/api';

function ProfileAvatar({ src, name }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (!showImage) {
    return (
      <div
        aria-hidden="true"
        className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-2 border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] text-3xl font-bold text-[var(--jk-sage-700)]"
      >
        {(name || 'U')[0].toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name || 'Foto profil'}
      width={96}
      height={96}
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className="h-24 w-24 shrink-0 rounded-full border-2 border-[var(--jk-wood-400)] object-cover"
    />
  );
}

export default function ProfilePage() {
  const { user, updateProfile, refreshUser, logout } = useAuth();
  const navigate = useNavigate();

  const [prevUserId, setPrevUserId] = useState(user?.id);
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });

  if (user?.id !== prevUserId) {
    setPrevUserId(user?.id);
    setName(user?.name || '');
    setPhone(user?.phone || '');
  }

  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetMsg, setResetMsg] = useState({ type: '', text: '' });
  const [requestResetLoading, setRequestResetLoading] = useState(false);
  const [confirmPartnerOpen, setConfirmPartnerOpen] = useState(false);
  const [partnerLoading, setPartnerLoading] = useState(false);
  const [partnerModalError, setPartnerModalError] = useState('');
  const [partnerMsg, setPartnerMsg] = useState({ type: '', text: '' });

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setProfileLoading(true);
    setProfileMsg({ type: '', text: '' });

    try {
      if (photoFile) {
        const formData = new FormData();
        formData.append('name', name);
        formData.append('phone', phone);
        formData.append('photo', photoFile);
        await updateProfile(formData);
      } else {
        await updateProfile({ name, phone });
      }
      setProfileMsg({ type: 'success', text: 'Profil berhasil diperbarui.' });
    } catch (err) {
      setProfileMsg({
        type: 'error',
        text: err.response?.data?.error || 'Gagal memperbarui profil.',
      });
    } finally {
      setProfileLoading(false);
    }
  };

  const handleRequestResetToken = async () => {
    if (!user?.email) return;
    setRequestResetLoading(true);
    setResetMsg({ type: '', text: '' });

    try {
      const res = await api.post('/auth/forgot-password', { email: user.email });
      setResetMsg({
        type: 'success',
        text: res.data?.message || 'Instruksi reset telah dikirim.',
      });
    } catch (err) {
      setResetMsg({
        type: 'error',
        text: err.response?.data?.error || 'Gagal meminta token reset kata sandi.',
      });
    } finally {
      setRequestResetLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetToken || !newPassword) {
      setResetMsg({ type: 'error', text: 'Token dan kata sandi baru wajib diisi.' });
      return;
    }
    if (newPassword.length < 8) {
      setResetMsg({ type: 'error', text: 'Kata sandi baru minimal 8 karakter.' });
      return;
    }

    setResetLoading(true);
    setResetMsg({ type: '', text: '' });

    try {
      const res = await api.post('/auth/reset-password', {
        token: resetToken.trim(),
        password: newPassword,
      });
      setResetMsg({
        type: 'success',
        text: res.data?.message || 'Kata sandi berhasil diperbarui.',
      });
      setNewPassword('');
    } catch (err) {
      setResetMsg({
        type: 'error',
        text: err.response?.data?.error || 'Gagal memperbarui kata sandi.',
      });
    } finally {
      setResetLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleOpenPartnerConfirm = () => {
    setPartnerModalError('');
    setConfirmPartnerOpen(true);
  };

  const handleBecomePartner = async () => {
    setPartnerLoading(true);
    setPartnerModalError('');
    setPartnerMsg({ type: '', text: '' });
    try {
      const res = await api.post('/auth/become-partner');
      await refreshUser();
      setConfirmPartnerOpen(false);
      setPartnerMsg({
        type: 'success',
        text:
          res.data?.message ||
          'Pengajuan menjadi pemilik kos telah dikirim. Peran Anda tetap sebagai pencari kos hingga disetujui oleh admin.',
      });
    } catch (err) {
      setPartnerModalError(err.response?.data?.error || 'Pendaftaran mitra gagal dikirim.');
    } finally {
      setPartnerLoading(false);
    }
  };

  const serverBase = import.meta.env.VITE_API_URL
    ? import.meta.env.VITE_API_URL.replace('/api', '')
    : 'http://localhost:5001';

  const avatarSrc =
    photoPreview ||
    (user?.photo_url
      ? user.photo_url.startsWith('http')
        ? user.photo_url
        : `${serverBase}${user.photo_url}`
      : null);

  const inputClass =
    'min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]';

  return (
    <div className="flex-1 bg-[var(--jk-cream-50)] py-7 sm:py-8">
      <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
        <header>
          <p className="jk-label text-[var(--jk-sage-700)]">Pengaturan akun</p>
          <h1 className="jk-display mt-1 text-[clamp(1.6rem,2vw+0.8rem,2.2rem)] font-semibold leading-tight text-[var(--jk-ink)]">
            Profil &amp; Keamanan Akun
          </h1>
          <p className="mt-1 text-sm text-[var(--jk-muted)]">
            Kelola identitas akun JeJakos, informasi kontak, dan pengaturan kata sandi Anda.
          </p>
        </header>

        {/* Clean 2-Column Layout */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left 5 cols: Identity Card + Partner Upgrade */}
          <div className="space-y-6 lg:col-span-5">
            <section className="rounded-[18px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-6">
              <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-start sm:text-left">
                <ProfileAvatar src={avatarSrc} name={user?.name || user?.email} />

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                    <h2 className="jk-display truncate text-xl font-semibold text-[var(--jk-ink)]">
                      {user?.name || 'Tanpa Nama'}
                    </h2>
                    <span className="rounded-full bg-[var(--jk-sage-600)] px-2.5 py-0.5 text-[11px] font-bold uppercase text-white">
                      {user?.role}
                    </span>
                  </div>

                  <p className="truncate text-sm text-[var(--jk-ink-body)]">{user?.email}</p>
                  {user?.phone && (
                    <p className="jk-tabular text-xs font-semibold text-[var(--jk-muted)]">
                      {user.phone}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2 sm:justify-start">
                    {user?.role !== 'pencari' && user?.is_verified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-success-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--jk-success-text)]">
                        <FiCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Email Terverifikasi</span>
                      </span>
                    ) : user?.role !== 'pencari' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-warn-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--jk-warn-text)]">
                        <FiClock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Belum Verifikasi</span>
                        <Link to="/verify-email" className="ml-1 underline">
                          Verifikasi
                        </Link>
                      </span>
                    ) : null}

                    {user?.role === 'pencari' && user?.partner_pending && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-warn-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--jk-warn-text)]">
                        <FiClock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Pengajuan Pemilik: Menunggu Admin</span>
                      </span>
                    )}

                    {user?.role === 'pencari' && !user?.partner_pending && user?.partner_rejected && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-danger-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--jk-danger-text)]">
                        <FiSlash className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Pengajuan Pemilik Ditolak</span>
                      </span>
                    )}

                    {user?.role === 'pemilik' &&
                      (user?.is_approved ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-success-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--jk-success-text)]">
                          <FiShield className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Disetujui Admin</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-warn-bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--jk-warn-text)]">
                          <FiClock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Menunggu Admin</span>
                        </span>
                      ))}
                  </div>
                </div>
              </div>

              <div className="mt-5 border-t border-[var(--jk-sage-200)] pt-4">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[11px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-cream-50)] px-4 py-2 text-xs font-bold text-[var(--jk-danger-text)] transition-colors hover:bg-[var(--jk-danger-bg)]"
                >
                  <FiLogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Keluar dari Akun</span>
                </button>
              </div>
            </section>

            {/* Partner Application Card (Pencari only) */}
            {user?.role === 'pencari' && (
              <section className="rounded-[18px] bg-[var(--jk-sage-900)] p-6 text-[var(--jk-cream-50)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--jk-wood-200)]">
                    Kemitraan JeJakos
                  </p>
                  {user?.partner_pending && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-warn-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-warn-text)]">
                      <FiClock className="h-3 w-3" aria-hidden="true" />
                      <span>Menunggu ACC Admin</span>
                    </span>
                  )}
                  {!user?.partner_pending && user?.partner_rejected && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--jk-danger-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-danger-text)]">
                      <FiSlash className="h-3 w-3" aria-hidden="true" />
                      <span>Pengajuan Ditolak</span>
                    </span>
                  )}
                </div>

                {user?.partner_pending ? (
                  <>
                    <h2 className="jk-display mt-2 text-xl font-semibold">
                      Pengajuan Pemilik Sedang Diverifikasi
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--jk-sage-200)]">
                      Pengajuan Anda menjadi mitra pemilik kos telah diterima. Selama menunggu
                      persetujuan admin, akun Anda tetap berperan sebagai{' '}
                      <strong className="font-bold text-[var(--jk-cream-50)]">Pencari Kos</strong>.
                      Akses dashboard pemilik akan aktif otomatis setelah disetujui admin.
                    </p>

                    {partnerMsg.text && (
                      <div
                        role={partnerMsg.type === 'error' ? 'alert' : 'status'}
                        className={`mt-4 rounded-[12px] border p-3 text-xs font-semibold ${
                          partnerMsg.type === 'success'
                            ? 'border-[var(--jk-sage-200)]/40 bg-[var(--jk-sage-700)] text-[var(--jk-cream-50)]'
                            : 'border-[var(--jk-danger-fill)] bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)]'
                        }`}
                      >
                        {partnerMsg.text}
                      </div>
                    )}

                    <div className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-[12px] border border-[var(--jk-sage-200)]/30 bg-[var(--jk-sage-700)]/70 px-4 py-2.5 text-sm font-bold text-[var(--jk-cream-100)]">
                      <FiClock className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Menunggu Verifikasi Admin</span>
                    </div>
                  </>
                ) : (
                  <>
                    <h2 className="jk-display mt-1.5 text-xl font-semibold">
                      {user?.partner_rejected
                        ? 'Pengajuan sebelumnya ditolak'
                        : 'Punya atau mengelola kos di Jambi?'}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--jk-sage-200)]">
                      {user?.partner_rejected
                        ? 'Pengajuan mitra pemilik kos Anda sebelumnya ditolak oleh admin. Pastikan data profil (nama lengkap dan nomor HP/WhatsApp) sudah lengkap, lalu ajukan kembali untuk diverifikasi ulang.'
                        : 'Daftar sebagai mitra pemilik untuk mengelola listing kamar, pesanan sewa, dan tagihan penghuni secara digital setelah diverifikasi admin.'}
                    </p>

                    {partnerMsg.text && (
                      <div
                        role={partnerMsg.type === 'error' ? 'alert' : 'status'}
                        className={`mt-4 rounded-[12px] border p-3 text-xs font-semibold ${
                          partnerMsg.type === 'success'
                            ? 'border-[var(--jk-sage-200)]/40 bg-[var(--jk-sage-700)] text-[var(--jk-cream-50)]'
                            : 'border-[var(--jk-danger-fill)] bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)]'
                        }`}
                      >
                        {partnerMsg.text}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleOpenPartnerConfirm}
                      disabled={partnerLoading}
                      className="jk-btn-primary mt-5 w-full text-sm"
                    >
                      <FiHome className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {user?.partner_rejected
                          ? 'Ajukan Kembali Menjadi Pemilik'
                          : 'Daftar Menjadi Pemilik'}
                      </span>
                    </button>
                  </>
                )}
              </section>
            )}
          </div>

          {/* Right 7 cols: Edit Profile + Password Reset */}
          <div className="space-y-6 lg:col-span-7">
            {/* Edit Profile */}
            <section className="jk-card p-6 sm:p-7">
              <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)]">
                Kelola Profil
              </h2>
              <p className="mt-0.5 text-xs text-[var(--jk-muted)]">
                Perbarui nama lengkap, nomor WhatsApp, dan foto profil akun Anda.
              </p>

              {profileMsg.text && (
                <div
                  role={profileMsg.type === 'error' ? 'alert' : 'status'}
                  className={`mt-4 rounded-[12px] border p-3.5 text-xs font-semibold ${
                    profileMsg.type === 'success'
                      ? 'border-[var(--jk-success-text)]/25 bg-[var(--jk-success-bg)] text-[var(--jk-success-text)]'
                      : 'border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)]'
                  }`}
                >
                  {profileMsg.text}
                </div>
              )}

              <form onSubmit={handleUpdateProfile} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="prof-name"
                      className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
                    >
                      Nama Lengkap
                    </label>
                    <input
                      id="prof-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Nama lengkap"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prof-phone"
                      className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
                    >
                      Nomor Telepon / WhatsApp
                    </label>
                    <input
                      id="prof-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="081234567890"
                      className={`${inputClass} jk-tabular`}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="prof-photo"
                    className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
                  >
                    Foto Profil (Maks. 5MB JPG, PNG, WebP)
                  </label>
                  <input
                    id="prof-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoChange}
                    className="w-full rounded-[10px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-2 text-xs text-[var(--jk-ink-body)] file:mr-3 file:min-h-9 file:cursor-pointer file:rounded-[8px] file:border file:border-[var(--jk-sage-border)] file:bg-[var(--jk-sage-100)] file:px-3.5 file:py-1.5 file:text-xs file:font-bold file:text-[var(--jk-ink)] hover:file:bg-[var(--jk-sage-200)]"
                  />
                </div>

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={profileLoading}
                    className="jk-btn-primary text-sm"
                  >
                    {profileLoading ? 'Menyimpan...' : 'Simpan Perubahan'}
                  </button>
                </div>
              </form>
            </section>

            {/* Change Password */}
            <section className="jk-card p-6 sm:p-7">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="jk-display text-xl font-semibold text-[var(--jk-ink)]">
                    Ubah Kata Sandi
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--jk-muted)]">
                    Minta token reset ke email terdaftar lalu tetapkan kata sandi baru Anda.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleRequestResetToken}
                  disabled={requestResetLoading}
                  className="jk-btn-outline shrink-0 self-start text-xs sm:self-auto"
                >
                  {requestResetLoading ? 'Mengirim...' : 'Minta Token Reset'}
                </button>
              </div>

              {resetMsg.text && (
                <div
                  role={resetMsg.type === 'error' ? 'alert' : 'status'}
                  className={`mt-4 rounded-[12px] border p-3.5 text-xs font-semibold ${
                    resetMsg.type === 'success'
                      ? 'border-[var(--jk-success-text)]/25 bg-[var(--jk-success-bg)] text-[var(--jk-success-text)]'
                      : 'border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)]'
                  }`}
                >
                  {resetMsg.text}
                </div>
              )}

              <form onSubmit={handleResetPassword} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="pwd-token"
                    className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
                  >
                    Token Reset
                  </label>
                  <input
                    id="pwd-token"
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder="Tempel token reset di sini"
                    className={`${inputClass} font-mono text-xs`}
                  />
                </div>

                <div>
                  <label
                    htmlFor="pwd-new"
                    className="mb-1.5 block text-xs font-bold text-[var(--jk-ink)]"
                  >
                    Kata Sandi Baru (Min. 8 karakter)
                  </label>
                  <div className="relative">
                    <input
                      id="pwd-new"
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Masukkan kata sandi baru"
                      className={`${inputClass} pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((visible) => !visible)}
                      aria-label={
                        showNewPassword
                          ? 'Sembunyikan kata sandi baru'
                          : 'Tampilkan kata sandi baru'
                      }
                      className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-[10px] text-[var(--jk-muted)] hover:text-[var(--jk-ink)]"
                    >
                      {showNewPassword ? (
                        <FiEyeOff className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <FiEye className="h-5 w-5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="jk-btn-secondary text-sm"
                  >
                    {resetLoading ? 'Memperbarui...' : 'Perbarui Kata Sandi'}
                  </button>
                </div>
              </form>
            </section>
          </div>
        </div>
      </div>

      {/* Floating Confirmation Modal for Partner Application */}
      <AnimatedModal
        isOpen={confirmPartnerOpen}
        onClose={() => {
          if (!partnerLoading) setConfirmPartnerOpen(false);
        }}
        title="Konfirmasi Mitra Pemilik"
        subtitle="Pengajuan pendaftaran pemilik kos di JeJakos"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4 text-left">
          <div className="rounded-[14px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-50)] p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--jk-sage-700)]">
              Akun yang diajukan
            </p>
            <p className="mt-1 text-sm font-bold text-[var(--jk-ink)]">
              {user?.name || 'Tanpa Nama'}
            </p>
            <p className="text-xs text-[var(--jk-muted)]">{user?.email}</p>
          </div>

          <ul className="space-y-2.5 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-4 text-xs leading-relaxed text-[var(--jk-ink-body)]">
            <li className="flex items-start gap-2.5">
              <FiClock
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--jk-warn-text)]"
                aria-hidden="true"
              />
              <span>
                Pengajuan Anda akan dikirim ke antrean verifikasi admin JeJakos terlebih dahulu.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <FiShield
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--jk-sage-700)]"
                aria-hidden="true"
              />
              <span>
                <strong className="font-bold text-[var(--jk-ink)]">
                  Selama belum disetujui admin, peran Anda tetap sebagai Pencari Kos
                </strong>{' '}
                sehingga aktivitas pencarian, pemesanan, dan tagihan tetap berjalan normal.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <FiCheckCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--jk-wood-500)]"
                aria-hidden="true"
              />
              <span>
                Setelah verifikasi disetujui admin, akun Anda otomatis aktif sebagai{' '}
                <strong className="font-bold text-[var(--jk-ink)]">Pemilik Kos</strong> untuk
                mengelola properti dan kamar.
              </span>
            </li>
          </ul>

          {partnerModalError && (
            <div
              role="alert"
              className="rounded-[12px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-3 text-xs font-semibold text-[var(--jk-danger-text)]"
            >
              {partnerModalError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-[var(--jk-cream-300)] pt-4">
            <button
              type="button"
              disabled={partnerLoading}
              onClick={() => setConfirmPartnerOpen(false)}
              className="jk-btn-outline min-h-11 px-4 text-xs font-bold"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={partnerLoading}
              onClick={handleBecomePartner}
              className="jk-btn-primary inline-flex min-h-11 items-center gap-2 px-5 text-xs font-bold disabled:opacity-50"
            >
              <FiCheck className="h-4 w-4" aria-hidden="true" />
              <span>{partnerLoading ? 'Mengirim Pengajuan...' : 'Ya, Ajukan Sekarang'}</span>
            </button>
          </div>
        </div>
      </AnimatedModal>
    </div>
  );
}
