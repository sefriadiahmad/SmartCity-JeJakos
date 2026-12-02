import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiClock,
  FiFileText,
  FiRefreshCw,
  FiShield,
  FiTrash2,
  FiUpload,
  FiXCircle,
} from 'react-icons/fi';
import api from '../../services/api';
import useAuth from '../../hooks/useAuth';
import { getPhotoUrl } from '../../utils/imageUrl';

const DOC_TYPES = [
  { value: 'ktp', label: 'Identitas Pemilik (KTP / SIM)' },
  { value: 'kepemilikan', label: 'Bukti Kepemilikan / Pengelolaan Kos' },
  { value: 'izin_usaha', label: 'Izin Usaha / Surat Keterangan Domisili (Opsional)' },
  { value: 'lainnya', label: 'Dokumen Pendukung Lainnya' },
];

const VERIF_BADGE = {
  approved: {
    label: 'Terverifikasi Admin',
    cls: 'border-[#b9d5c7] bg-[#e6eee9] text-[#1f6b58]',
    Icon: FiCheckCircle,
  },
  pending: {
    label: 'Menunggu Verifikasi',
    cls: 'border-amber-200 bg-amber-50 text-amber-800',
    Icon: FiClock,
  },
  rejected: {
    label: 'Ditolak / Perlu Perbaikan',
    cls: 'border-rose-200 bg-rose-50 text-rose-800',
    Icon: FiXCircle,
  },
};

export default function VerifikasiMitraPage() {
  const { refreshUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [onboarding, setOnboarding] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [resubmitting, setResubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [form, setForm] = useState({
    business_name: '',
    business_phone: '',
    business_address: '',
  });
  const [docType, setDocType] = useState('ktp');
  const [docLabel, setDocLabel] = useState('');
  const [docFile, setDocFile] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [profRes, ovRes] = await Promise.all([
        api.get('/mitra/profile'),
        api.get('/mitra/overview'),
      ]);
      const prof = profRes.data?.profile;
      setProfile(prof);
      setOnboarding(ovRes.data?.onboarding || null);
      if (prof) {
        setForm({
          business_name: prof.business_name || '',
          business_phone: prof.business_phone || '',
          business_address: prof.business_address || '',
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.error || 'Gagal memuat profil verifikasi mitra' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.put('/mitra/profile', form);
      setProfile(res.data?.profile);
      setFeedback({ type: 'success', text: 'Profil usaha mitra berhasil disimpan.' });
      const ovRes = await api.get('/mitra/overview');
      setOnboarding(ovRes.data?.onboarding || null);
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.error || 'Gagal menyimpan profil usaha' });
    } finally {
      setSaving(false);
    }
  };

  const handleUploadDoc = async (e) => {
    e.preventDefault();
    if (!docFile) {
      setFeedback({ type: 'error', text: 'Pilih berkas dokumen terlebih dahulu.' });
      return;
    }
    setUploading(true);
    setFeedback({ type: '', text: '' });
    try {
      const fd = new FormData();
      fd.append('file', docFile);
      fd.append('doc_type', docType);
      if (docLabel.trim()) fd.append('doc_label', docLabel.trim());

      await api.post('/mitra/documents', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setDocFile(null);
      setDocLabel('');
      setFeedback({ type: 'success', text: 'Dokumen verifikasi berhasil diunggah.' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.error || 'Gagal mengunggah dokumen' });
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDoc = async (docId) => {
    if (!window.confirm('Hapus dokumen verifikasi ini?')) return;
    try {
      await api.delete(`/mitra/documents/${docId}`);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.error || 'Gagal menghapus dokumen' });
    }
  };

  const handleResubmit = async () => {
    setResubmitting(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.post('/mitra/resubmit-verification');
      setProfile(res.data?.profile);
      await refreshUser();
      setFeedback({ type: 'success', text: res.data?.message || 'Pengajuan verifikasi ulang berhasil dikirim.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.error || 'Gagal mengajukan ulang verifikasi' });
    } finally {
      setResubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-1 justify-center bg-[#f5f7f3] py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#1f6b58] border-t-transparent" />
      </div>
    );
  }

  const verifStatus = profile?.is_approved ? 'approved' : (profile?.verification_status || 'pending');
  const badge = VERIF_BADGE[verifStatus] || VERIF_BADGE.pending;
  const BadgeIcon = badge.Icon;

  return (
    <div className="flex-1 bg-[#f5f7f3] py-8">
      <div className="mx-auto max-w-5xl space-y-6 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="jk-label mb-1">Onboarding & Verifikasi Mitra</p>
            <h1 className="font-[family-name:var(--font-display)] text-3xl text-[#18352f]">
              Profil Usaha & Dokumen
            </h1>
            <p className="mt-1 text-sm text-[#60736d]">
              Lengkapi identitas usaha dan dokumen verifikasi agar listing kos Anda dapat ditayangkan.
            </p>
          </div>
          <span className={`inline-flex items-center gap-1.5 self-start rounded-full border px-3.5 py-1.5 text-xs font-bold ${badge.cls}`}>
            <BadgeIcon className="h-4 w-4" />
            {badge.label}
          </span>
        </div>

        {feedback.text && (
          <div className={`rounded-2xl border p-4 text-xs font-semibold ${feedback.type === 'success' ? 'border-[#b9d5c7] bg-[#e6eee9] text-[#18352f]' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
            {feedback.text}
          </div>
        )}

        {/* Verification status banner */}
        {verifStatus === 'rejected' && (
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <FiAlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div className="text-xs text-rose-900">
                <p className="text-sm font-bold">Pengajuan Verifikasi Ditolak / Perlu Perbaikan</p>
                <p className="mt-1">
                  <strong>Alasan Admin:</strong> {profile?.rejection_reason || 'Mohon periksa kelengkapan data usaha dan kejelasan dokumen yang diunggah.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleResubmit}
              disabled={resubmitting}
              className="inline-flex shrink-0 items-center gap-2 rounded-[14px] bg-rose-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-800 disabled:opacity-50"
            >
              <FiRefreshCw className="h-3.5 w-3.5" />
              {resubmitting ? 'Mengirim...' : 'Ajukan Verifikasi Ulang'}
            </button>
          </div>
        )}

        {verifStatus === 'pending' && (
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3 text-xs text-amber-900">
              <FiClock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <p className="text-sm font-bold">Akun Menunggu Tinjauan Admin</p>
                <p className="mt-1 leading-relaxed">
                  Admin memeriksa kelengkapan dokumen dan foto (bukan inspeksi fisik). Pastikan profil usaha dan minimal 1 dokumen identitas/kepemilikan sudah diunggah.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleResubmit}
              disabled={resubmitting}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-[14px] border border-amber-300 bg-white px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              <FiRefreshCw className="h-3.5 w-3.5" />
              {resubmitting ? 'Memproses...' : 'Kirim Ulang Pengajuan'}
            </button>
          </div>
        )}

        {verifStatus === 'approved' && (
          <div className="flex items-start gap-3 rounded-2xl border border-[#b9d5c7] bg-[#e6eee9]/70 p-4 text-xs text-[#18352f]">
            <FiShield className="mt-0.5 h-5 w-5 shrink-0 text-[#1f6b58]" />
            <div>
              <p className="text-sm font-bold text-[#1f6b58]">Akun Mitra Terverifikasi</p>
              <p className="mt-0.5 text-[#31564c]">
                Verifikasi dokumen telah disetujui admin. Anda dapat mendaftarkan kos, menambah kamar, dan mempublikasikan listing.
              </p>
            </div>
          </div>
        )}

        {/* M1.4 Onboarding Checklist */}
        {onboarding && (
          <section className="jk-card p-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-[#18352f]">Panduan Awal Mitra (Onboarding)</h2>
                <p className="text-xs text-[#60736d]">
                  Selesaikan langkah berikut agar listing kos pertama Anda siap menerima penyewa.
                </p>
              </div>
              <span className="text-xs font-extrabold text-[#1f6b58]">
                {onboarding.completedCount} / {onboarding.totalSteps} Selesai
              </span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#e6eee9]">
              <div
                className="h-full rounded-full bg-[#1f6b58] transition-all duration-300"
                style={{ width: `${Math.round((onboarding.completedCount / onboarding.totalSteps) * 100)}%` }}
              />
            </div>
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {onboarding.steps.map((step, idx) => (
                <Link
                  key={step.id}
                  to={step.link}
                  className={`flex items-center gap-3 rounded-2xl border p-3.5 text-xs transition ${
                    step.done
                      ? 'border-[#b9d5c7] bg-[#e6eee9]/50 text-[#18352f]'
                      : 'border-[#dce7e1] bg-white text-[#60736d] hover:border-[#1f6b58]'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      step.done ? 'bg-[#1f6b58] text-white' : 'bg-[#f5efe4] text-[#c9784a]'
                    }`}
                  >
                    {step.done ? '✓' : idx + 1}
                  </span>
                  <span className="font-semibold">{step.title}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* M1.2 Business Profile Form */}
        <section className="jk-card p-6">
          <h2 className="text-base font-bold text-[#18352f]">1. Profil Usaha Pemilik Kos</h2>
          <p className="mt-0.5 text-xs text-[#60736d]">
            Informasi usaha yang digunakan untuk verifikasi dan kontak operasional kos Anda.
          </p>

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-bold text-[#18352f]">
                Nama Usaha / Pengelola Kos <span className="text-rose-500">*</span>
                <input
                  type="text"
                  required
                  value={form.business_name}
                  onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                  placeholder="Contoh: Griya Melati Jambi"
                  className="mt-1.5 w-full rounded-[14px] border border-[#dce7e1] bg-white px-3.5 py-2.5 text-sm font-normal focus:border-[#1f6b58] focus:outline-none"
                />
              </label>

              <label className="block text-xs font-bold text-[#18352f]">
                Nomor Telepon / WhatsApp Usaha <span className="text-rose-500">*</span>
                <input
                  type="tel"
                  required
                  value={form.business_phone}
                  onChange={(e) => setForm({ ...form, business_phone: e.target.value })}
                  placeholder="081234567890"
                  className="mt-1.5 w-full rounded-[14px] border border-[#dce7e1] bg-white px-3.5 py-2.5 text-sm font-normal focus:border-[#1f6b58] focus:outline-none"
                />
              </label>
            </div>

            <label className="block text-xs font-bold text-[#18352f]">
              Alamat Lengkap Usaha / Pengelola <span className="text-rose-500">*</span>
              <textarea
                required
                rows={2}
                value={form.business_address}
                onChange={(e) => setForm({ ...form, business_address: e.target.value })}
                placeholder="Jl. Lintas Sumatera KM 15, Mendalo Darat, Kab. Muaro Jambi"
                className="mt-1.5 w-full rounded-[14px] border border-[#dce7e1] bg-white px-3.5 py-2.5 text-sm font-normal focus:border-[#1f6b58] focus:outline-none"
              />
            </label>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="rounded-[14px] bg-[#1f6b58] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#18352f] disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan Profil Usaha'}
              </button>
            </div>
          </form>
        </section>

        {/* M1.2 Verification Documents */}
        <section className="jk-card p-6">
          <h2 className="text-base font-bold text-[#18352f]">2. Dokumen Verifikasi</h2>
          <p className="mt-0.5 text-xs text-[#60736d]">
            Unggah KTP/identitas pemilik dan bukti kepemilikan atau surat kuasa pengelolaan kos (JPG, PNG, WebP, atau PDF maks. 5MB).
          </p>

          <form onSubmit={handleUploadDoc} className="mt-5 rounded-2xl border border-[#dce7e1] bg-[#f5f7f3] p-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-bold text-[#18352f]">
                Jenis Dokumen
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="mt-1.5 w-full rounded-[14px] border border-[#dce7e1] bg-white px-3 py-2 text-xs font-medium focus:border-[#1f6b58] focus:outline-none"
                >
                  {DOC_TYPES.map((dt) => (
                    <option key={dt.value} value={dt.value}>
                      {dt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-bold text-[#18352f]">
                Keterangan Dokumen (Opsional)
                <input
                  type="text"
                  value={docLabel}
                  onChange={(e) => setDocLabel(e.target.value)}
                  placeholder="Contoh: KTP Pemilik a.n Budi"
                  className="mt-1.5 w-full rounded-[14px] border border-[#dce7e1] bg-white px-3 py-2 text-xs font-normal focus:border-[#1f6b58] focus:outline-none"
                />
              </label>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                className="text-xs text-[#60736d] file:mr-3 file:rounded-xl file:border-0 file:bg-[#e6eee9] file:px-3.5 file:py-2 file:text-xs file:font-bold file:text-[#1f6b58] hover:file:bg-[#dce7e1]"
              />
              <button
                type="submit"
                disabled={uploading || !docFile}
                className="inline-flex items-center justify-center gap-2 rounded-[14px] bg-[#c9784a] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#b76238] disabled:opacity-50"
              >
                <FiUpload className="h-3.5 w-3.5" />
                {uploading ? 'Mengunggah...' : 'Unggah Dokumen'}
              </button>
            </div>
          </form>

          {/* Uploaded Documents List */}
          <div className="mt-5 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#60736d]">
              Dokumen Terunggah ({profile?.documents?.length || 0})
            </h3>
            {!profile?.documents?.length ? (
              <div className="rounded-2xl border border-dashed border-[#dce7e1] bg-[#fffcf7] py-8 text-center text-xs text-[#60736d]">
                Belum ada dokumen verifikasi yang diunggah.
              </div>
            ) : (
              <div className="divide-y divide-[#dce7e1] rounded-2xl border border-[#dce7e1] bg-white">
                {profile.documents.map((doc) => {
                  const typeInfo = DOC_TYPES.find((d) => d.value === doc.doc_type);
                  return (
                    <div key={doc.id} className="flex items-center justify-between gap-3 p-4 text-xs">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e6eee9] text-[#1f6b58]">
                          <FiFileText className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#18352f]">
                            {doc.doc_label || typeInfo?.label || doc.doc_type}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#60736d]">
                            {typeInfo?.label} · Diunggah {new Date(doc.created_at).toLocaleDateString('id-ID')}
                          </p>
                          {doc.notes && (
                            <p className="mt-1 text-[11px] text-rose-700">Catatan: {doc.notes}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <a
                          href={getPhotoUrl(doc.file_url)}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-xl border border-[#dce7e1] px-3 py-1.5 text-[11px] font-bold text-[#31564c] hover:bg-[#e6eee9]"
                        >
                          Lihat
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDeleteDoc(doc.id)}
                          aria-label="Hapus dokumen"
                          className="rounded-xl p-2 text-rose-600 hover:bg-rose-50"
                        >
                          <FiTrash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
