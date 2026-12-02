import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiBell, FiCheckCircle, FiCreditCard, FiSettings } from 'react-icons/fi';
import api from '../../services/api';

export default function PengaturanMitraPage() {
  const [form, setForm] = useState({
    bank_name: '',
    bank_account_number: '',
    bank_account_name: '',
    reminder_days_before: 3,
    notify_inapp: true,
    notify_email: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    api.get('/mitra/profile')
      .then((res) => {
        const p = res.data?.profile;
        if (p) {
          setForm({
            bank_name: p.bank_name || '',
            bank_account_number: p.bank_account_number || '',
            bank_account_name: p.bank_account_name || '',
            reminder_days_before: p.reminder_days_before || 3,
            notify_inapp: p.notify_inapp ?? true,
            notify_email: p.notify_email ?? true,
          });
        }
      })
      .catch(() => setFeedback({ type: 'error', text: 'Gagal memuat pengaturan mitra' }))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.put('/mitra/profile', form);
      setFeedback({ type: 'success', text: 'Pengaturan penerimaan pembayaran & pengingat berhasil disimpan.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.error || 'Gagal menyimpan pengaturan' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-1 justify-center bg-[#f5f7f3] py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#1f6b58] border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex-1 bg-[#f5f7f3] py-8">
      <div className="mx-auto max-w-4xl space-y-6 px-4 sm:px-6 lg:px-8">
        <div>
          <p className="jk-label mb-1">Notifikasi & Pengaturan Mitra (M5.6 & M10)</p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl text-[#18352f]">
            Rekening Penerimaan & Pengingat
          </h1>
          <p className="mt-1 text-sm text-[#60736d]">
            Atur rekening bank penerima pembayaran sewa, jadwal pengingat jatuh tempo penyewa, serta preferensi notifikasi Anda.
          </p>
        </div>

        {feedback.text && (
          <div className={`flex items-center gap-2 rounded-2xl border p-4 text-xs font-semibold ${feedback.type === 'success' ? 'border-[#b9d5c7] bg-[#e6eee9] text-[#18352f]' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
            <FiCheckCircle className="h-4 w-4 shrink-0 text-[#1f6b58]" />
            <span>{feedback.text}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Bank Account (M10.4) */}
          <section className="jk-card p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#dce7e1] pb-3">
              <FiCreditCard className="h-5 w-5 text-[#1f6b58]" />
              <div>
                <h2 className="text-base font-bold text-[#18352f]">Rekening Penerimaan Pembayaran</h2>
                <p className="text-xs text-[#60736d]">Digunakan sebagai tujuan penerusan pembayaran sewa atau transfer langsung dari penyewa.</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block text-xs font-bold text-[#18352f]">
                Nama Bank / E-Wallet
                <input
                  type="text"
                  value={form.bank_name}
                  onChange={(e) => setForm({ ...form, bank_name: e.target.value })}
                  placeholder="Contoh: Bank Jambi / BCA / BSI"
                  className="mt-1.5 w-full rounded-[14px] border border-[#dce7e1] px-3.5 py-2.5 text-sm font-normal"
                />
              </label>

              <label className="block text-xs font-bold text-[#18352f]">
                Nomor Rekening
                <input
                  type="text"
                  value={form.bank_account_number}
                  onChange={(e) => setForm({ ...form, bank_account_number: e.target.value })}
                  placeholder="Contoh: 3001234567"
                  className="mt-1.5 w-full rounded-[14px] border border-[#dce7e1] px-3.5 py-2.5 text-sm font-mono font-normal"
                />
              </label>

              <label className="block text-xs font-bold text-[#18352f]">
                Atas Nama Pemilik Rekening
                <input
                  type="text"
                  value={form.bank_account_name}
                  onChange={(e) => setForm({ ...form, bank_account_name: e.target.value })}
                  placeholder="Nama sesuai buku tabungan"
                  className="mt-1.5 w-full rounded-[14px] border border-[#dce7e1] px-3.5 py-2.5 text-sm font-normal"
                />
              </label>
            </div>
          </section>

          {/* Reminder & Notification Preferences (M5.6, M10.2, M10.3) */}
          <section className="jk-card p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#dce7e1] pb-3">
              <FiBell className="h-5 w-5 text-[#1f6b58]" />
              <div>
                <h2 className="text-base font-bold text-[#18352f]">Jadwal Pengingat & Preferensi Notifikasi</h2>
                <p className="text-xs text-[#60736d]">Atur kapan sistem mengirim pengingat tagihan otomatis kepada penyewa Anda.</p>
              </div>
            </div>

            <label className="block max-w-xs text-xs font-bold text-[#18352f]">
              Kirim Pengingat Sebelum Jatuh Tempo (Hari)
              <select
                value={form.reminder_days_before}
                onChange={(e) => setForm({ ...form, reminder_days_before: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-[14px] border border-[#dce7e1] bg-white px-3.5 py-2.5 text-sm font-normal"
              >
                <option value={1}>1 hari sebelum jatuh tempo (H-1)</option>
                <option value={3}>3 hari sebelum jatuh tempo (H-3)</option>
                <option value={5}>5 hari sebelum jatuh tempo (H-5)</option>
                <option value={7}>7 hari sebelum jatuh tempo (H-7)</option>
              </select>
            </label>

            <div className="space-y-2.5 pt-2 text-xs">
              <label className="flex cursor-pointer items-center gap-2.5 font-semibold text-[#18352f]">
                <input
                  type="checkbox"
                  checked={form.notify_inapp}
                  onChange={(e) => setForm({ ...form, notify_inapp: e.target.checked })}
                  className="h-4 w-4 rounded text-[#1f6b58]"
                />
                Aktifkan notifikasi dalam aplikasi untuk pemesanan baru, pembayaran, pengaduan, ulasan, dan langganan
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 font-semibold text-[#18352f]">
                <input
                  type="checkbox"
                  checked={form.notify_email}
                  onChange={(e) => setForm({ ...form, notify_email: e.target.checked })}
                  className="h-4 w-4 rounded text-[#1f6b58]"
                />
                Aktifkan pengingat dan ringkasan notifikasi via Email
              </label>
            </div>
          </section>

          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <Link to="/profile" className="inline-flex items-center gap-2 text-xs font-bold text-[#1f6b58] hover:underline">
              <FiSettings className="h-4 w-4" />
              Kelola Kata Sandi & Profil Pribadi di Profil Saya →
            </Link>

            <button
              type="submit"
              disabled={saving}
              className="rounded-[14px] bg-[#1f6b58] px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#18352f] disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
