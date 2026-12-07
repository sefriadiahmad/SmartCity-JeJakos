import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  FiClock,
  FiCheckCircle,
  FiHome,
  FiFlag,
  FiXCircle,
  FiSlash,
  FiMapPin,
  FiMessageCircle,
  FiCreditCard,
} from 'react-icons/fi';
import AnimatedModal from '../common/AnimatedModal';
import { formatCurrency } from '../../utils/formatCurrency';
import { getPhotoUrl } from '../../utils/imageUrl';
import api from '../../services/api';

const STATUS_CONFIG = {
  pending: {
    label: 'Menunggu Konfirmasi',
    badgeClass:
      'bg-[var(--jk-warn-bg)] text-[var(--jk-warn-text)] border-[var(--jk-warn-fill)]/35',
    icon: FiClock,
    desc: 'Menunggu persetujuan dari pemilik kos.',
  },
  accepted: {
    label: 'Diterima',
    badgeClass:
      'bg-[var(--jk-info-bg)] text-[var(--jk-info-text)] border-[var(--jk-info-fill)]/35',
    icon: FiCheckCircle,
    desc: 'Pemilik menyetujui pesanan. Lakukan pembayaran atau hubungi pemilik untuk proses masuk.',
  },
  active: {
    label: 'Penghuni Aktif',
    badgeClass:
      'bg-[var(--jk-success-bg)] text-[var(--jk-success-text)] border-[var(--jk-sage-border)]',
    icon: FiHome,
    desc: 'Anda saat ini tercatat sebagai penghuni aktif di kos ini.',
  },
  completed: {
    label: 'Selesai',
    badgeClass:
      'bg-[var(--jk-cream-200)] text-[var(--jk-ink-body)] border-[var(--jk-cream-border)]',
    icon: FiFlag,
    desc: 'Masa sewa kamar telah berakhir.',
  },
  rejected: {
    label: 'Ditolak',
    badgeClass:
      'bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)] border-[var(--jk-danger-fill)]/35',
    icon: FiXCircle,
    desc: 'Pemesanan tidak dapat diterima oleh pemilik.',
  },
  cancelled: {
    label: 'Dibatalkan',
    badgeClass:
      'bg-[var(--jk-cream-200)] text-[var(--jk-muted)] border-[var(--jk-cream-300)]',
    icon: FiSlash,
    desc: 'Pemesanan telah dibatalkan.',
  },
};

function BookingDetailContent({ booking, onClose, onBookingCancelled }) {
  const navigate = useNavigate();
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [chatError, setChatError] = useState('');
  const [showConfirmCancel, setShowConfirmCancel] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const statusInfo = STATUS_CONFIG[booking.status] || {
    label: booking.status,
    badgeClass:
      'bg-[var(--jk-cream-200)] text-[var(--jk-ink-body)] border-[var(--jk-cream-border)]',
    icon: FiClock,
    desc: '',
  };
  const StatusIcon = statusInfo.icon;

  const canCancel = booking.status === 'pending' || booking.status === 'accepted';
  const photoRaw = booking.room?.primary_photo || booking.kos?.primary_photo;
  const photoSrc = !imgFailed && photoRaw ? getPhotoUrl(photoRaw) : null;

  const handleCancelBooking = async () => {
    setCancelling(true);
    setCancelError('');
    try {
      await api.put(`/bookings/${booking.id}/status`, {
        status: 'cancelled',
        notes: 'Dibatalkan oleh pencari kos',
      });
      setShowConfirmCancel(false);
      if (onBookingCancelled) {
        onBookingCancelled(booking.id);
      }
      onClose();
    } catch (err) {
      setCancelError(err.response?.data?.error || 'Gagal membatalkan pemesanan');
    } finally {
      setCancelling(false);
    }
  };

  const handleStartChat = async () => {
    setChatError('');
    try {
      const res = await api.post('/conversations', {
        kos_id: booking.kos?.id,
        recipient_id: booking.owner?.id || booking.kos?.owner_id,
      });
      const convId = res.data?.conversation?.id;
      if (convId) {
        onClose();
        navigate(`/conversations?id=${convId}`);
      }
    } catch (err) {
      setChatError(err.response?.data?.error || 'Gagal menghubungkan percakapan');
    }
  };

  const ownerPhone = booking.owner?.phone;
  const waUrl = ownerPhone
    ? `https://wa.me/${ownerPhone.replace(/^0/, '62').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
        `Halo ${booking.owner?.name || 'Bapak/Ibu'}, mengenai pemesanan #${booking.id} untuk kamar ${
          booking.room?.room_number || ''
        } di ${booking.kos?.name || ''} via JeJakos.`
      )}`
    : null;

  return (
    <div className="space-y-5 text-left">
      {/* Status Summary Banner */}
      <div className="rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-4 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${statusInfo.badgeClass}`}
          >
            <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{statusInfo.label}</span>
          </span>
        </div>
        {statusInfo.desc && (
          <p className="text-xs font-medium leading-relaxed text-[var(--jk-ink-body)]">
            {statusInfo.desc}
          </p>
        )}
        {booking.notes && (
          <p className="text-xs italic text-[var(--jk-muted)]">
            Catatan: &ldquo;{booking.notes}&rdquo;
          </p>
        )}
      </div>

      {/* Kos & Unit Information */}
      <div className="space-y-2">
        <span className="jk-label block text-[11px] text-[var(--jk-muted)]">
          Informasi Properti
        </span>
        <div className="flex items-start gap-3.5 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-3.5">
          {photoSrc ? (
            <img
              src={photoSrc}
              alt={booking.kos?.name || 'Foto properti kos'}
              onError={() => setImgFailed(true)}
              className="h-16 w-16 shrink-0 rounded-[10px] border border-[var(--jk-cream-300)] object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[10px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]">
              <FiHome className="h-6 w-6" aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <Link
              to={`/kos/${booking.kos?.id}`}
              onClick={onClose}
              className="block truncate text-sm font-bold text-[var(--jk-ink)] hover:text-[var(--jk-wood-500)]"
            >
              {booking.kos?.name}
            </Link>
            <p className="flex items-center gap-1 truncate text-xs text-[var(--jk-muted)]">
              <FiMapPin className="h-3.5 w-3.5 shrink-0 text-[var(--jk-sage-600)]" aria-hidden="true" />
              <span className="truncate">
                {booking.kos?.address}, {booking.kos?.district}
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span className="font-bold text-[var(--jk-sage-700)]">
                Unit: {booking.room?.room_number || `Kamar #${booking.room?.id}`}
              </span>
              <span className="text-[var(--jk-cream-border)]" aria-hidden="true">
                /
              </span>
              <span className="jk-tabular font-bold text-[var(--jk-wood-500)]">
                {formatCurrency(booking.room?.price)} / {booking.room?.pay_period || 'bulan'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Rent Schedule & Dates */}
      <div className="space-y-2">
        <span className="jk-label block text-[11px] text-[var(--jk-muted)]">
          Jadwal Sewa
        </span>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-3">
            <span className="block text-[11px] font-medium text-[var(--jk-muted)]">
              Tanggal Check-in
            </span>
            <span className="jk-tabular mt-0.5 block text-xs font-bold text-[var(--jk-ink)]">
              {booking.check_in_date || '-'}
            </span>
          </div>
          <div className="rounded-[12px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-3">
            <span className="block text-[11px] font-medium text-[var(--jk-muted)]">
              Tanggal Check-out
            </span>
            <span className="jk-tabular mt-0.5 block text-xs font-bold text-[var(--jk-ink)]">
              {booking.check_out_date || 'Fleksibel / Belum Ditentukan'}
            </span>
          </div>
        </div>
      </div>

      {/* Owner Information & Contact */}
      <div className="space-y-2">
        <span className="jk-label block text-[11px] text-[var(--jk-muted)]">
          Kontak Pemilik Kos
        </span>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--jk-sage-200)] bg-[var(--jk-sage-100)] text-xs font-bold text-[var(--jk-sage-700)]">
              {(booking.owner?.name || 'P')[0].toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-[var(--jk-ink)]">
                {booking.owner?.name || 'Pemilik Kos'}
              </p>
              <p className="jk-tabular truncate text-[11px] text-[var(--jk-muted)]">
                {booking.owner?.phone || 'Nomor HP belum tersedia'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleStartChat}
              className="jk-btn-outline inline-flex min-h-10 items-center gap-1.5 px-3 text-xs font-bold"
            >
              <FiMessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Chat</span>
            </button>
            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noreferrer"
                className="jk-btn-secondary inline-flex min-h-10 items-center px-3 text-xs font-bold"
              >
                WhatsApp
              </a>
            )}
          </div>
        </div>
        {chatError && (
          <p
            role="alert"
            className="rounded-[10px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--jk-danger-text)]"
          >
            {chatError}
          </p>
        )}
      </div>

      {/* Accepted Payment Callout */}
      {booking.status === 'accepted' && (
        <div className="space-y-2.5 rounded-[14px] border border-[var(--jk-sage-border)] bg-[var(--jk-sage-50)] p-4 text-xs">
          <div className="flex items-center gap-2 font-bold text-[var(--jk-sage-900)]">
            <FiCheckCircle className="h-4 w-4 shrink-0 text-[var(--jk-sage-600)]" aria-hidden="true" />
            <span>Pesanan Disetujui: Menunggu Pembayaran</span>
          </div>
          <p className="leading-relaxed text-[var(--jk-ink-body)]">
            Pemilik telah menyetujui pesanan Anda. Segera lakukan pembayaran tagihan sewa pertama untuk mengaktifkan status penghuni kamar ini.
          </p>
          <div className="pt-0.5">
            <Link
              to="/invoices"
              onClick={onClose}
              className="jk-btn-primary inline-flex min-h-11 items-center gap-2 px-4 text-xs font-bold"
            >
              <FiCreditCard className="h-4 w-4" aria-hidden="true" />
              <span>Buka Menu Tagihan &amp; Bayar Sekarang</span>
            </Link>
          </div>
        </div>
      )}

      {/* Cancellation Confirmation Box */}
      {showConfirmCancel && (
        <div className="space-y-2.5 rounded-[14px] border border-[var(--jk-danger-fill)]/40 bg-[var(--jk-danger-bg)] p-4 text-xs text-[var(--jk-danger-text)]">
          <p className="font-bold">Konfirmasi Pembatalan</p>
          <p className="leading-relaxed">
            Apakah Anda yakin ingin membatalkan pemesanan kamar ini? Tindakan ini tidak dapat diurungkan.
          </p>
          {cancelError && <p className="font-bold">{cancelError}</p>}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={cancelling}
              onClick={handleCancelBooking}
              className="min-h-10 rounded-[10px] bg-[var(--jk-danger-fill)] px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
            >
              {cancelling ? 'Membatalkan...' : 'Ya, Batalkan Pesanan'}
            </button>
            <button
              type="button"
              disabled={cancelling}
              onClick={() => setShowConfirmCancel(false)}
              className="jk-btn-outline min-h-10 px-3 text-xs font-semibold"
            >
              Jangan Batalkan
            </button>
          </div>
        </div>
      )}

      {/* Footer Actions */}
      <div className="flex items-center justify-between gap-3 border-t border-[var(--jk-cream-300)] pt-4">
        {canCancel && !showConfirmCancel ? (
          <button
            type="button"
            onClick={() => setShowConfirmCancel(true)}
            className="min-h-10 rounded-[10px] px-2 text-xs font-bold text-[var(--jk-danger-text)] underline-offset-4 hover:underline"
          >
            Batalkan Pemesanan
          </button>
        ) : (
          <div />
        )}

        <button
          type="button"
          onClick={onClose}
          className="jk-btn-outline min-h-11 px-5 text-xs font-bold"
        >
          Tutup
        </button>
      </div>
    </div>
  );
}

export default function BookingDetailModal({
  isOpen,
  onClose,
  booking,
  onBookingCancelled,
}) {
  const createdLabel = booking?.created_at
    ? `Diajukan pada ${new Date(booking.created_at).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })}`
    : '';

  return (
    <AnimatedModal
      isOpen={Boolean(isOpen && booking)}
      onClose={onClose}
      title={booking ? `Detail Pemesanan #${booking.id}` : 'Detail Pemesanan'}
      subtitle={createdLabel}
      maxWidthClass="max-w-lg"
    >
      {booking && (
        <BookingDetailContent
          key={booking.id}
          booking={booking}
          onClose={onClose}
          onBookingCancelled={onBookingCancelled}
        />
      )}
    </AnimatedModal>
  );
}
