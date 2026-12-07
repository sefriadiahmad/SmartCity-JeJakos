import { useId, useState } from 'react';
import { FiAlertTriangle, FiStar } from 'react-icons/fi';
import api from '../../services/api';

export default function ReviewForm({ bookings = [], onCreated }) {
  const idPrefix = useId();
  const [bookingId, setBookingId] = useState('');
  const [rating, setRating] = useState(0);
  const [content, setContent] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!rating) {
      setError('Pilih rating bintang terlebih dahulu.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const result = await api.post('/reviews', {
        booking_id: Number(bookingId),
        rating,
        content: content.trim() || null,
      });
      setBookingId('');
      setRating(0);
      setContent('');
      onCreated(result.data);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.errors?.[0]?.msg ||
          'Gagal mengirim ulasan.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (!bookings.length) return null;

  return (
    <form
      onSubmit={submit}
      className="space-y-4 rounded-[16px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-50)] p-5"
    >
      <div>
        <h3 className="jk-display text-lg font-semibold text-[var(--jk-ink)]">
          Bagikan pengalaman hunian Anda
        </h3>
        <p className="mt-0.5 text-xs text-[var(--jk-muted)]">
          Ulasan Anda membantu pencari kos lain di Jambi menilai kondisi kamar dan lingkungan.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-[10px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--jk-danger-text)]"
        >
          <FiAlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <label
          htmlFor={`${idPrefix}-booking`}
          className="block text-xs font-bold text-[var(--jk-ink)]"
        >
          Kamar yang ditempati
        </label>
        <select
          id={`${idPrefix}-booking`}
          required
          value={bookingId}
          onChange={(event) => setBookingId(event.target.value)}
          className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2 text-xs font-semibold text-[var(--jk-ink)]"
        >
          <option value="">Pilih kamar yang pernah atau sedang ditempati</option>
          {bookings.map((booking) => (
            <option key={booking.id} value={booking.id}>
              Kamar {booking.room?.room_number || booking.room_id}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="space-y-1.5">
        <legend className="text-xs font-bold text-[var(--jk-ink)]">Penilaian bintang</legend>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((star) => {
            const active = star <= rating;
            return (
              <button
                key={star}
                type="button"
                aria-pressed={active}
                aria-label={`Beri ${star} bintang`}
                onClick={() => setRating(star)}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-[10px] border border-transparent transition-colors hover:bg-[var(--jk-sage-100)]"
              >
                <FiStar
                  className={`h-6 w-6 ${
                    active
                      ? 'fill-[var(--jk-warn-fill)] text-[var(--jk-warn-fill)]'
                      : 'text-[var(--jk-cream-border)]'
                  }`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
          {rating > 0 && (
            <span className="jk-tabular ml-2 text-xs font-bold text-[var(--jk-ink)]">
              {rating} / 5
            </span>
          )}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <label
          htmlFor={`${idPrefix}-content`}
          className="block text-xs font-bold text-[var(--jk-ink)]"
        >
          Cerita pengalaman (opsional)
        </label>
        <textarea
          id={`${idPrefix}-content`}
          value={content}
          onChange={(event) => setContent(event.target.value)}
          maxLength={2000}
          rows={3}
          placeholder="Ceritakan kenyamanan kamar, kebersihan, kecepatan respons pemilik, atau suasana sekitar..."
          className="w-full resize-y rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2.5 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
        />
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving || !bookingId || !rating}
          className="jk-btn-primary text-xs sm:text-sm"
        >
          {saving ? 'Mengirim...' : 'Kirim Ulasan'}
        </button>
      </div>
    </form>
  );
}
