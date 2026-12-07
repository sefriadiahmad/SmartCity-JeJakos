import { useId, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiCheck, FiInfo, FiAlertTriangle } from 'react-icons/fi';
import useAuth from '../../hooks/useAuth';
import api from '../../services/api';
import { formatCurrency } from '../../utils/formatCurrency';
import { getPhotoUrl } from '../../utils/imageUrl';
import AnimatedModal from '../common/AnimatedModal';

function getTodayDate() {
  return new Date().toISOString().split('T')[0];
}

function getTomorrowDate() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

function addMonthsToDate(dateStr, months) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  d.setMonth(d.getMonth() + Number(months));
  return d.toISOString().split('T')[0];
}

function RoomThumb({ src, alt }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src) && failedSrc !== src;

  if (!showImage) {
    return (
      <div
        aria-hidden="true"
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] border border-[var(--jk-sage-200)] bg-[var(--jk-cream-50)] text-xs font-bold text-[var(--jk-sage-700)]"
      >
        KM
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={48}
      height={48}
      onError={() => setFailedSrc(src)}
      className="h-12 w-12 shrink-0 rounded-[10px] border border-[var(--jk-sage-200)] object-cover"
    />
  );
}

function BookingModalContent({ onClose, kos, initialRoom, onBookingSuccess }) {
  const idPrefix = useId();
  const navigate = useNavigate();
  const { user } = useAuth();

  const availableRooms = useMemo(() => {
    return (kos?.rooms || []).filter((r) => r.is_available);
  }, [kos]);

  const [selectedRoomId, setSelectedRoomId] = useState(() => {
    if (initialRoom && initialRoom.id) return String(initialRoom.id);
    const firstAvail = (kos?.rooms || []).find((r) => r.is_available);
    return firstAvail ? String(firstAvail.id) : '';
  });

  const [checkInDate, setCheckInDate] = useState(getTomorrowDate);
  const [durationMonths, setDurationMonths] = useState(1);
  const [customCheckOut, setCustomCheckOut] = useState('');
  const [isCustomDuration, setIsCustomDuration] = useState(false);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successBooking, setSuccessBooking] = useState(null);

  const selectedRoom = useMemo(() => {
    if (!selectedRoomId) return initialRoom || availableRooms[0] || null;
    return (
      (kos?.rooms || []).find((r) => String(r.id) === String(selectedRoomId)) ||
      initialRoom ||
      null
    );
  }, [selectedRoomId, kos, initialRoom, availableRooms]);

  const calculatedCheckOut = useMemo(() => {
    if (isCustomDuration) {
      return customCheckOut;
    }
    return addMonthsToDate(checkInDate, durationMonths);
  }, [checkInDate, durationMonths, isCustomDuration, customCheckOut]);

  const estimatedTotal = useMemo(() => {
    if (!selectedRoom?.price) return 0;
    const price = Number(selectedRoom.price);
    if (selectedRoom.pay_period === 'tahunan') {
      return price * Math.max(1, Math.round(durationMonths / 12));
    }
    return price * (isCustomDuration ? 1 : durationMonths);
  }, [selectedRoom, durationMonths, isCustomDuration]);

  const isOwner = user && user.id === kos.owner_id;
  const isPemilikRole = user && user.role === 'pemilik';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }

    if (isOwner) {
      setError('Pemilik tidak dapat memesan kamar di kos sendiri.');
      return;
    }

    if (isPemilikRole && user.role !== 'admin') {
      setError(
        'Akun Anda terdaftar sebagai Pemilik Kos. Pemesanan kamar hanya dapat dilakukan oleh akun Pencari Kos.'
      );
      return;
    }

    if (!selectedRoom || !selectedRoom.id) {
      setError('Pilih kamar yang ingin dipesan.');
      return;
    }

    if (!checkInDate) {
      setError('Pilih tanggal check-in.');
      return;
    }

    if (calculatedCheckOut && calculatedCheckOut < checkInDate) {
      setError('Tanggal check-out tidak boleh lebih awal dari tanggal check-in.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const payload = {
        room_id: Number(selectedRoom.id),
        check_in_date: checkInDate,
        check_out_date: calculatedCheckOut || null,
        notes: notes ? notes.trim() : null,
      };

      const res = await api.post('/bookings', payload);
      const createdBooking = res.data?.booking;

      setSuccessBooking(createdBooking);
      if (onBookingSuccess) {
        onBookingSuccess(createdBooking);
      }
    } catch (err) {
      const serverMsg = err.response?.data?.error;
      setError(
        serverMsg || 'Gagal mengajukan pemesanan. Silakan periksa kembali formulir Anda.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (successBooking) {
    return (
      <div className="space-y-5 py-2 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[var(--jk-success-text)]/25 bg-[var(--jk-success-bg)] text-[var(--jk-success-text)]">
          <FiCheck className="h-7 w-7" aria-hidden="true" />
        </div>

        <div className="space-y-1.5">
          <h3 className="jk-display text-xl font-semibold text-[var(--jk-ink)]">
            Pemesanan Berhasil Diajukan
          </h3>
          <p className="mx-auto max-w-sm text-xs leading-relaxed text-[var(--jk-ink-body)]">
            Pengajuan Anda untuk{' '}
            <strong className="font-bold text-[var(--jk-ink)]">{kos.name}</strong> (Unit:{' '}
            <strong className="font-bold text-[var(--jk-sage-700)]">
              {selectedRoom?.room_number || `Kamar #${selectedRoom?.id}`}
            </strong>
            ) tercatat dengan status{' '}
            <span className="inline-block rounded-full bg-[var(--jk-warn-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--jk-warn-text)]">
              Menunggu Konfirmasi
            </span>
            .
          </p>
        </div>

        <div className="space-y-2 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-4 text-left text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-[var(--jk-muted)]">ID Pemesanan</span>
            <span className="jk-tabular font-bold text-[var(--jk-ink)]">#{successBooking.id}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[var(--jk-muted)]">Tanggal Check-in</span>
            <span className="jk-tabular font-bold text-[var(--jk-ink)]">
              {successBooking.check_in_date}
            </span>
          </div>
          {successBooking.check_out_date && (
            <div className="flex justify-between gap-2">
              <span className="text-[var(--jk-muted)]">Tanggal Check-out</span>
              <span className="jk-tabular font-bold text-[var(--jk-ink)]">
                {successBooking.check_out_date}
              </span>
            </div>
          )}
          <div className="flex justify-between gap-2 border-t border-[var(--jk-cream-300)] pt-2">
            <span className="text-[var(--jk-muted)]">Harga Sewa</span>
            <span className="jk-tabular font-extrabold text-[var(--jk-wood-500)]">
              {formatCurrency(selectedRoom?.price)} / {selectedRoom?.pay_period || 'bulan'}
            </span>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-[var(--jk-muted)]">
          Pemilik kos ({kos.owner_name || 'Pemilik Terverifikasi'}) akan meninjau pesanan Anda.
          Pantau status konfirmasi dan tagihan di halaman Pemesanan Saya.
        </p>

        <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate('/bookings');
            }}
            className="jk-btn-primary flex-1 text-xs sm:text-sm"
          >
            Lihat Pemesanan Saya
          </button>
          <button
            type="button"
            onClick={onClose}
            className="jk-btn-outline text-xs sm:text-sm"
          >
            Tutup
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-left">
      {/* Auth / Role Warnings */}
      {!user && (
        <div className="space-y-2.5 rounded-[14px] border border-[var(--jk-warn-fill)]/35 bg-[var(--jk-warn-bg)] p-4 text-xs text-[var(--jk-warn-text)]">
          <div className="flex items-center gap-2 font-bold">
            <FiInfo className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Masuk diperlukan untuk memesan kamar</span>
          </div>
          <p className="leading-relaxed">
            Silakan masuk terlebih dahulu dengan akun pencari kos Anda agar pengajuan sewa tercatat di riwayat akun.
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate('/login');
            }}
            className="jk-btn-primary min-h-10 px-4 py-2 text-xs"
          >
            Masuk Sekarang
          </button>
        </div>
      )}

      {isOwner && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-[12px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-3.5 text-xs font-medium text-[var(--jk-danger-text)]"
        >
          <FiAlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Anda adalah pemilik properti ini dan tidak dapat memesan kos milik sendiri.</span>
        </div>
      )}

      {isPemilikRole && !isOwner && user?.role !== 'admin' && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-[12px] border border-[var(--jk-warn-fill)]/35 bg-[var(--jk-warn-bg)] p-3.5 text-xs font-medium text-[var(--jk-warn-text)]"
        >
          <FiAlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Akun Anda terdaftar sebagai <strong>Pemilik Kos</strong>. Pemesanan hanya tersedia untuk akun{' '}
            <strong>Pencari Kos</strong>.
          </span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-[12px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-3.5 text-xs font-semibold text-[var(--jk-danger-text)]"
        >
          <FiAlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Room Selector & Preview */}
      <div className="space-y-2">
        <label
          htmlFor={`${idPrefix}-room-select`}
          className="block text-xs font-bold text-[var(--jk-ink)]"
        >
          Pilih kamar yang dipesan
        </label>

        {availableRooms.length > 1 && (
          <select
            id={`${idPrefix}-room-select`}
            value={selectedRoomId}
            onChange={(e) => setSelectedRoomId(e.target.value)}
            className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2 text-xs font-semibold text-[var(--jk-ink)]"
          >
            {availableRooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.room_number || `Kamar #${r.id}`}: {formatCurrency(r.price)} /{' '}
                {r.pay_period || 'bulan'}
              </option>
            ))}
          </select>
        )}

        {selectedRoom ? (
          <div className="flex items-center justify-between gap-3 rounded-[14px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] p-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <RoomThumb
                src={getPhotoUrl(
                  selectedRoom.primary_photo || selectedRoom.photos?.[0]?.photo_url
                )}
                alt={selectedRoom.room_number || 'Kamar pilihan'}
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[var(--jk-ink)]">
                  {selectedRoom.room_number || `Kamar #${selectedRoom.id}`}
                </p>
                <p className="truncate text-xs text-[var(--jk-muted)]">
                  {selectedRoom.description || 'Unit kamar siap huni'}
                </p>
              </div>
            </div>
            <div className="jk-tabular shrink-0 text-right">
              <p className="text-sm font-extrabold text-[var(--jk-wood-500)]">
                {formatCurrency(selectedRoom.price)}
              </p>
              <p className="text-[11px] font-medium text-[var(--jk-sage-700)]">
                per {selectedRoom.pay_period || 'bulan'}
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-3.5 text-center text-xs text-[var(--jk-muted)]">
            Tidak ada kamar yang tersedia saat ini.
          </div>
        )}
      </div>

      {/* Check-in Date */}
      <div className="space-y-1.5">
        <label
          htmlFor={`${idPrefix}-check-in`}
          className="block text-xs font-bold text-[var(--jk-ink)]"
        >
          Tanggal rencana masuk (Check-in) <span className="text-[var(--jk-danger-text)]">*</span>
        </label>
        <input
          id={`${idPrefix}-check-in`}
          type="date"
          min={getTodayDate()}
          value={checkInDate}
          onChange={(e) => setCheckInDate(e.target.value)}
          required
          className="jk-tabular min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2 text-sm font-medium text-[var(--jk-ink)]"
        />
      </div>

      {/* Duration Selector */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[var(--jk-ink)]">Durasi sewa</span>
          <button
            type="button"
            onClick={() => setIsCustomDuration(!isCustomDuration)}
            className="min-h-9 rounded-[8px] px-2 text-xs font-bold text-[var(--jk-sage-700)] underline-offset-4 hover:text-[var(--jk-ink)] hover:underline"
          >
            {isCustomDuration ? 'Pilih Preset Durasi' : 'Atur Check-out Manual'}
          </button>
        </div>

        {!isCustomDuration ? (
          <div className="grid grid-cols-4 gap-2">
            {[1, 3, 6, 12].map((m) => {
              const active = durationMonths === m;
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDurationMonths(m)}
                  className={`jk-tabular min-h-11 rounded-[10px] border text-xs font-bold transition-colors ${
                    active
                      ? 'border-[var(--jk-sage-600)] bg-[var(--jk-sage-600)] text-white'
                      : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink)] hover:border-[var(--jk-sage-border)] hover:bg-[var(--jk-sage-50)]'
                  }`}
                >
                  {m === 12 ? '1 Tahun' : `${m} Bln`}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-1">
            <label htmlFor={`${idPrefix}-check-out`} className="sr-only">
              Tanggal check-out manual
            </label>
            <input
              id={`${idPrefix}-check-out`}
              type="date"
              min={checkInDate || getTodayDate()}
              value={customCheckOut}
              onChange={(e) => setCustomCheckOut(e.target.value)}
              className="jk-tabular min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2 text-sm font-medium text-[var(--jk-ink)]"
            />
          </div>
        )}

        {calculatedCheckOut && (
          <p className="text-xs text-[var(--jk-muted)]">
            Estimasi berakhir:{' '}
            <strong className="font-semibold text-[var(--jk-ink)]">
              {new Date(calculatedCheckOut).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </strong>
          </p>
        )}
      </div>

      {/* Notes */}
      <div className="space-y-1.5">
        <label
          htmlFor={`${idPrefix}-notes`}
          className="block text-xs font-bold text-[var(--jk-ink)]"
        >
          Catatan untuk pemilik (opsional)
        </label>
        <textarea
          id={`${idPrefix}-notes`}
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={1000}
          placeholder="Contoh: Mahasiswa UNJA semester 3, bawa motor, rencana masuk pagi..."
          className="w-full resize-none rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-50)] px-3.5 py-2.5 text-sm text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)]"
        />
      </div>

      {/* Price Summary */}
      <div className="space-y-2 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-[var(--jk-ink-body)]">
          <span>
            Estimasi biaya sewa ({isCustomDuration ? '1 periode' : `${durationMonths} bulan`})
          </span>
          <span className="jk-tabular font-bold text-[var(--jk-ink)]">
            {formatCurrency(estimatedTotal)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-[var(--jk-cream-300)] pt-2">
          <span className="text-xs font-bold text-[var(--jk-ink)]">Total tagihan awal</span>
          <span className="jk-tabular text-base font-extrabold text-[var(--jk-wood-500)]">
            {formatCurrency(estimatedTotal)}
          </span>
        </div>
      </div>

      {/* Sticky Actions Footer */}
      <div className="sticky -bottom-5 -mx-5 flex items-center justify-end gap-2.5 border-t border-[var(--jk-cream-300)] bg-[var(--jk-cream-50)]/96 px-5 py-3.5 backdrop-blur-xs sm:-mx-6 sm:px-6">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className="jk-btn-outline text-xs sm:text-sm"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={
            isSubmitting ||
            !user ||
            isOwner ||
            (isPemilikRole && user?.role !== 'admin') ||
            !selectedRoom?.is_available
          }
          className="jk-btn-primary text-xs sm:text-sm"
        >
          {isSubmitting ? 'Mengirim...' : 'Ajukan Pemesanan'}
        </button>
      </div>
    </form>
  );
}

export default function BookingModal({
  isOpen,
  onClose,
  kos,
  initialRoom = null,
  onBookingSuccess,
}) {
  return (
    <AnimatedModal
      isOpen={Boolean(isOpen && kos)}
      onClose={onClose}
      title="Ajukan Pemesanan Kamar"
      subtitle={kos?.name}
      maxWidthClass="max-w-lg"
    >
      {kos && (
        <BookingModalContent
          key={`${kos.id}_${initialRoom?.id || 'default'}`}
          onClose={onClose}
          kos={kos}
          initialRoom={initialRoom}
          onBookingSuccess={onBookingSuccess}
        />
      )}
    </AnimatedModal>
  );
}
