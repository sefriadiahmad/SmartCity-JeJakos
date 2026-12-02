import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  FiCheckCircle,
  FiCornerDownRight,
  FiFlag,
  FiMessageSquare,
  FiShield,
  FiStar,
  FiX,
} from 'react-icons/fi';
import api from '../../services/api';
import useAuth from '../../hooks/useAuth';

const REPORT_REASONS = [
  'Ujaran kebencian atau kata-kata kasar',
  'Mengandung data pribadi / nomor kontak sensitif',
  'Spam atau konten promosi tidak relevan',
  'Diduga ulasan palsu / tidak sesuai fakta sewa',
  'Pelanggaran ketentuan lainnya',
];

export default function UlasanMitraPage() {
  const { user } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState({
    total_reviews: 0,
    avg_rating: 0,
    avg_cleanliness: 0,
    avg_security: 0,
    avg_facilities: 0,
    avg_responsiveness: 0,
    unreplied_count: 0,
  });
  const [kosList, setKosList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Filters
  const [kosFilter, setKosFilter] = useState('');
  const [replyFilter, setReplyFilter] = useState('');
  const [ratingFilter, setRatingFilter] = useState('');

  // Reply state
  const [replyingId, setReplyingId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [saving, setSaving] = useState(false);

  // Report modal
  const [reportTarget, setReportTarget] = useState(null);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDesc, setReportDesc] = useState('');

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [revRes, kosRes] = await Promise.all([
        api.get('/mitra/reviews', {
          params: {
            ...(kosFilter && { kos_id: kosFilter }),
            ...(replyFilter && { replied: replyFilter }),
            ...(ratingFilter && { rating: ratingFilter }),
          },
        }),
        api.get(`/kos?owner_id=${user.id}&limit=100`),
      ]);
      setReviews(revRes.data?.reviews || []);
      if (revRes.data?.summary) setSummary(revRes.data.summary);
      setKosList(kosRes.data?.data || []);
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.error || 'Gagal memuat ulasan kos' });
    } finally {
      setLoading(false);
    }
  }, [user?.id, kosFilter, replyFilter, ratingFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmitReply = async (e, reviewId) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.post(`/mitra/reviews/${reviewId}/reply`, { reply: replyText.trim() });
      setReplyingId(null);
      setReplyText('');
      setFeedback({ type: 'success', text: 'Tanggapan Anda telah dipublikasikan pada ulasan tersebut.' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.error || 'Gagal mengirim tanggapan' });
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (!reportTarget) return;
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.post(`/mitra/reviews/${reportTarget.id}/report`, {
        reason: reportReason,
        description: reportDesc.trim() || null,
      });
      setReportTarget(null);
      setReportDesc('');
      setFeedback({ type: 'success', text: 'Laporan ulasan telah diteruskan ke Admin untuk ditinjau.' });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.error || 'Gagal melaporkan ulasan' });
    } finally {
      setSaving(false);
    }
  };

  const aspectBars = useMemo(() => [
    { label: 'Kebersihan', value: summary.avg_cleanliness },
    { label: 'Keamanan', value: summary.avg_security },
    { label: 'Fasilitas', value: summary.avg_facilities },
    { label: 'Responsivitas', value: summary.avg_responsiveness },
  ], [summary]);

  return (
    <div className="flex-1 bg-[#f5f7f3] py-8">
      <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
        <div>
          <p className="jk-label mb-1">Ulasan & Reputasi Kos (M7)</p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl text-[#18352f]">
            Ulasan Penghuni & Tanggapan
          </h1>
          <p className="mt-1 text-sm text-[#60736d]">
            Pantau penilaian penyewa per aspek, berikan tanggapan terbuka, atau laporkan ulasan yang melanggar ketentuan.
          </p>
        </div>

        {/* BR-01 & BR-02 Policy Notice */}
        <div className="flex items-start gap-3 rounded-2xl border border-[#b9d5c7] bg-[#e6eee9]/70 p-4 text-xs text-[#18352f]">
          <FiShield className="mt-0.5 h-5 w-5 shrink-0 text-[#1f6b58]" />
          <div>
            <p className="font-bold text-[#1f6b58]">Kebijakan Transparansi Ulasan JeJakos</p>
            <p className="mt-0.5 leading-relaxed text-[#31564c]">
              Hanya penyewa dengan riwayat sewa tercatat yang dapat menulis ulasan. Mitra dapat menanggapi ulasan secara terbuka namun tidak dapat menyunting atau menghapus ulasan. Jika ada pelanggaran ketentuan, gunakan tombol <strong>Laporkan</strong> agar ditinjau Admin.
            </p>
          </div>
        </div>

        {/* Rating Overview + Aspect Breakdown (M7.1) */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="jk-card flex flex-col justify-center p-6 text-center">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#60736d]">Rating Keseluruhan</p>
            <div className="mt-2 flex items-center justify-center gap-2">
              <FiStar className="h-8 w-8 fill-[#d4860b] text-[#d4860b]" />
              <span className="text-4xl font-extrabold text-[#18352f]">
                {summary.avg_rating > 0 ? summary.avg_rating.toFixed(1) : '0.0'}
              </span>
              <span className="text-sm text-[#60736d]">/ 5.0</span>
            </div>
            <p className="mt-2 text-xs text-[#60736d]">
              Dari <strong>{summary.total_reviews}</strong> ulasan ·{' '}
              <span className={summary.unreplied_count > 0 ? 'font-bold text-[#c9784a]' : 'text-[#1f6b58]'}>
                {summary.unreplied_count} belum ditanggapi
              </span>
            </p>
          </div>

          <div className="jk-card p-6 md:col-span-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#60736d]">Rating per Aspek</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {aspectBars.map((a) => (
                <div key={a.label} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-[#18352f]">{a.label}</span>
                    <span className="font-bold text-[#1f6b58]">{a.value > 0 ? a.value.toFixed(1) : '-'} / 5</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#e6eee9]">
                    <div
                      className="h-full rounded-full bg-[#1f6b58]"
                      style={{ width: `${Math.min(100, (a.value / 5) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {feedback.text && (
          <div className={`flex items-center justify-between rounded-2xl border p-4 text-xs font-semibold ${feedback.type === 'success' ? 'border-[#b9d5c7] bg-[#e6eee9] text-[#18352f]' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback({ type: '', text: '' })} aria-label="Tutup">
              <FiX className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Filters */}
        <div className="jk-card flex flex-wrap items-center gap-3 p-4">
          {kosList.length > 0 && (
            <select
              value={kosFilter}
              onChange={(e) => setKosFilter(e.target.value)}
              className="rounded-xl border border-[#dce7e1] bg-white px-3 py-2 text-xs text-[#18352f]"
            >
              <option value="">Semua Properti Kos</option>
              {kosList.map((k) => (
                <option key={k.id} value={k.id}>{k.name}</option>
              ))}
            </select>
          )}
          <select
            value={replyFilter}
            onChange={(e) => setReplyFilter(e.target.value)}
            className="rounded-xl border border-[#dce7e1] bg-white px-3 py-2 text-xs text-[#18352f]"
          >
            <option value="">Semua Status Tanggapan</option>
            <option value="false">Belum Ditanggapi</option>
            <option value="true">Sudah Ditanggapi</option>
          </select>
          <select
            value={ratingFilter}
            onChange={(e) => setRatingFilter(e.target.value)}
            className="rounded-xl border border-[#dce7e1] bg-white px-3 py-2 text-xs text-[#18352f]"
          >
            <option value="">Semua Rating</option>
            {[5, 4, 3, 2, 1].map((r) => (
              <option key={r} value={r}>{r} Bintang</option>
            ))}
          </select>
        </div>

        {/* Reviews List */}
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#1f6b58] border-t-transparent" />
          </div>
        ) : reviews.length === 0 ? (
          <div className="jk-card border-dashed p-12 text-center">
            <FiMessageSquare className="mx-auto h-10 w-10 text-[#91a69d]" />
            <h3 className="mt-3 text-sm font-bold text-[#18352f]">Belum Ada Ulasan</h3>
            <p className="mt-1 text-xs text-[#60736d]">
              Ulasan akan muncul di sini setelah penghuni kos memberikan penilaian.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {reviews.map((rv) => (
              <article key={rv.id} className="jk-card p-5 space-y-3">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e6eee9] text-sm font-bold text-[#1f6b58]">
                      {(rv.user_name || 'P')[0].toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#18352f]">{rv.user_name || 'Penyewa Terverifikasi'}</p>
                      <p className="text-[11px] text-[#60736d]">
                        {rv.kos_name} {rv.room_number ? `· ${rv.room_number}` : ''} ·{' '}
                        {new Date(rv.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-0.5 text-[#d4860b]">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <FiStar key={s} className={`h-4 w-4 ${s <= rv.rating ? 'fill-[#d4860b] text-[#d4860b]' : 'text-[#dce7e1]'}`} />
                      ))}
                    </span>
                    {rv.is_moderated && (
                      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold text-rose-800">
                        Disembunyikan Admin
                      </span>
                    )}
                  </div>
                </div>

                {rv.content && (
                  <p className="text-sm leading-relaxed text-[#31564c]">{rv.content}</p>
                )}

                {/* Existing Owner Reply */}
                {rv.owner_reply && (
                  <div className="rounded-2xl border border-[#dce7e1] bg-[#f5f7f3] p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#1f6b58]">
                        <FiCornerDownRight className="h-3.5 w-3.5" />
                        Tanggapan Anda
                      </span>
                      {rv.owner_reply_at && (
                        <span className="text-[10px] text-[#60736d]">
                          {new Date(rv.owner_reply_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-[#18352f]">{rv.owner_reply}</p>
                  </div>
                )}

                {/* Reply Form or Action Buttons */}
                {replyingId === rv.id ? (
                  <form onSubmit={(e) => handleSubmitReply(e, rv.id)} className="space-y-2 rounded-2xl border border-[#b9d5c7] bg-[#fffcf7] p-4">
                    <textarea
                      required
                      rows={3}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Tulis tanggapan yang ramah dan informatif untuk penghuni dan calon penyewa..."
                      className="w-full rounded-xl border border-[#dce7e1] bg-white px-3 py-2 text-xs focus:border-[#1f6b58] focus:outline-none"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => { setReplyingId(null); setReplyText(''); }}
                        className="rounded-xl px-3 py-1.5 text-xs font-semibold text-[#60736d]"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={saving || !replyText.trim()}
                        className="rounded-xl bg-[#1f6b58] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#18352f] disabled:opacity-50"
                      >
                        {saving ? 'Menyimpan...' : 'Publikasikan Tanggapan'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dce7e1] pt-3 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setReplyingId(rv.id);
                        setReplyText(rv.owner_reply || '');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#b9d5c7] bg-[#e6eee9] px-3 py-1.5 font-bold text-[#1f6b58] hover:bg-[#dce7e1]"
                    >
                      <FiCornerDownRight className="h-3.5 w-3.5" />
                      {rv.owner_reply ? 'Perbarui Tanggapan' : 'Tanggapi Ulasan'}
                    </button>

                    {rv.reported_by_me ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#60736d]">
                        <FiCheckCircle className="h-3.5 w-3.5 text-[#1f6b58]" />
                        Sudah Dilaporkan ke Admin
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setReportTarget(rv);
                          setReportReason(REPORT_REASONS[0]);
                          setReportDesc('');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <FiFlag className="h-3.5 w-3.5" />
                        Laporkan Pelanggaran
                      </button>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Report Modal (M7.3) */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-[#dce7e1] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#dce7e1] pb-3">
              <h3 className="text-base font-bold text-[#18352f]">Laporkan Ulasan ke Admin</h3>
              <button type="button" onClick={() => setReportTarget(null)} aria-label="Tutup"><FiX className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleSubmitReport} className="mt-4 space-y-4 text-xs">
              <p className="rounded-xl bg-[#f5efe4] p-3 text-[#60736d]">
                Admin hanya memoderasi ulasan yang melanggar ketentuan (ujaran kebencian, data pribadi, spam/palsu). Admin tidak mengubah rating penyewa.
              </p>
              <label className="block font-bold text-[#18352f]">
                Alasan Pelaporan <span className="text-rose-500">*</span>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#dce7e1] bg-white px-3 py-2"
                >
                  {REPORT_REASONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </label>
              <label className="block font-bold text-[#18352f]">
                Keterangan Tambahan (Opsional)
                <textarea
                  rows={3}
                  value={reportDesc}
                  onChange={(e) => setReportDesc(e.target.value)}
                  placeholder="Jelaskan bagian ulasan yang melanggar ketentuan..."
                  className="mt-1 w-full rounded-xl border border-[#dce7e1] px-3 py-2 font-normal"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setReportTarget(null)} className="rounded-xl px-4 py-2 font-semibold text-[#60736d]">Batal</button>
                <button type="submit" disabled={saving} className="rounded-xl bg-rose-700 px-4 py-2 font-bold text-white hover:bg-rose-800">
                  {saving ? 'Mengirim...' : 'Kirim Laporan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
