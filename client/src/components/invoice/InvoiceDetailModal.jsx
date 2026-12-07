import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiClock,
  FiAlertTriangle,
  FiCheckCircle,
  FiHome,
  FiMapPin,
  FiMessageCircle,
  FiCreditCard,
} from 'react-icons/fi';
import AnimatedModal from '../common/AnimatedModal';
import { formatCurrency } from '../../utils/formatCurrency';
import { getPhotoUrl } from '../../utils/imageUrl';
import api from '../../services/api';

const STATUS_CONFIG = {
  unpaid: {
    label: 'Belum Dibayar',
    badgeClass:
      'bg-[var(--jk-warn-bg)] text-[var(--jk-warn-text)] border-[var(--jk-warn-fill)]/35',
    icon: FiClock,
    desc: 'Tagihan sewa menunggu pembayaran sebelum jatuh tempo.',
  },
  overdue: {
    label: 'Lewat Jatuh Tempo',
    badgeClass:
      'bg-[var(--jk-danger-bg)] text-[var(--jk-danger-text)] border-[var(--jk-danger-fill)]/35',
    icon: FiAlertTriangle,
    desc: 'Tanggal jatuh tempo telah lewat. Mohon segera lunasi pembayaran.',
  },
  paid: {
    label: 'Lunas',
    badgeClass:
      'bg-[var(--jk-success-bg)] text-[var(--jk-success-text)] border-[var(--jk-sage-border)]',
    icon: FiCheckCircle,
    desc: 'Pembayaran telah dikonfirmasi dan tercatat lunas di sistem.',
  },
};

function InvoiceDetailContent({ invoice, onClose, onPaymentInitiated }) {
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const statusInfo = STATUS_CONFIG[invoice.status] || {
    label: invoice.status,
    badgeClass:
      'bg-[var(--jk-cream-200)] text-[var(--jk-ink-body)] border-[var(--jk-cream-border)]',
    icon: FiClock,
    desc: '',
  };
  const StatusIcon = statusInfo.icon;

  const isUnpaid = invoice.status === 'unpaid' || invoice.status === 'overdue';
  const photoSrc = !imgFailed && invoice.kos?.primary_photo ? getPhotoUrl(invoice.kos.primary_photo) : null;

  const handlePayNow = async () => {
    setPaying(true);
    setPayError('');
    try {
      const res = await api.post(`/invoices/${invoice.id}/pay`);
      const { redirect_url, token, order_id, is_mock } = res.data;

      if (onPaymentInitiated) {
        onPaymentInitiated({ invoice, redirect_url, token, order_id, is_mock });
      }

      if (redirect_url && !is_mock) {
        window.open(redirect_url, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setPayError(err.response?.data?.error || 'Gagal menyiapkan pembayaran Midtrans');
    } finally {
      setPaying(false);
    }
  };

  const ownerPhone = invoice.owner?.phone;
  const waUrl = ownerPhone
    ? `https://wa.me/${ownerPhone.replace(/^0/, '62').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
        `Halo ${invoice.owner?.name || 'Bapak/Ibu'}, mengenai tagihan sewa #${invoice.id} sebesar ${formatCurrency(
          invoice.amount
        )} untuk kamar ${invoice.room?.room_number || ''} di ${invoice.kos?.name || ''}.`
      )}`
    : null;

  return (
    <div className="space-y-5 text-left">
      {/* Status Badge & Amount Banner */}
      <div className="space-y-3 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${statusInfo.badgeClass}`}
          >
            <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{statusInfo.label}</span>
          </span>
          <span className="text-[11px] font-medium text-[var(--jk-muted)]">{statusInfo.desc}</span>
        </div>

        <div className="flex items-baseline justify-between gap-3 border-t border-[var(--jk-cream-300)] pt-3">
          <span className="text-xs font-semibold text-[var(--jk-muted)]">Jumlah Tagihan</span>
          <span className="jk-display jk-tabular shrink-0 text-right text-2xl font-semibold text-[var(--jk-wood-500)]">
            {formatCurrency(invoice.amount)}
          </span>
        </div>

        <div className="space-y-1.5 border-t border-[var(--jk-cream-300)] pt-2.5 text-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[var(--jk-muted)]">Batas Waktu (Jatuh Tempo)</span>
            <span
              className={`jk-tabular shrink-0 text-right font-bold ${
                invoice.status === 'overdue'
                  ? 'text-[var(--jk-danger-text)]'
                  : 'text-[var(--jk-ink)]'
              }`}
            >
              {invoice.due_date}
            </span>
          </div>

          {invoice.paid_at && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-[var(--jk-muted)]">Waktu Pembayaran</span>
              <span className="jk-tabular shrink-0 text-right font-semibold text-[var(--jk-sage-700)]">
                {new Date(invoice.paid_at).toLocaleString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
          )}

          {invoice.payment_method && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-[var(--jk-muted)]">Metode Bayar</span>
              <span className="min-w-0 text-right font-bold uppercase text-[var(--jk-ink)]">
                {invoice.payment_method === 'manual'
                  ? 'Catatan Manual Pemilik'
                  : invoice.payment_method}
              </span>
            </div>
          )}

          {invoice.payment_ref && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-[var(--jk-muted)]">Referensi / No. Trx</span>
              <span className="jk-tabular min-w-0 max-w-[210px] truncate font-mono text-[11px] text-[var(--jk-ink-body)]">
                {invoice.payment_ref}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Kos & Unit Information */}
      <div className="space-y-2">
        <span className="jk-label block text-[11px] text-[var(--jk-muted)]">
          Rincian Sewa
        </span>
        <div className="flex items-start gap-3.5 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-3.5">
          {photoSrc ? (
            <img
              src={photoSrc}
              alt={invoice.kos?.name || 'Foto kos'}
              onError={() => setImgFailed(true)}
              className="h-14 w-14 shrink-0 rounded-[10px] border border-[var(--jk-cream-300)] object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[10px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]">
              <FiHome className="h-5 w-5" aria-hidden="true" />
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-0.5 text-xs">
            <Link
              to={`/kos/${invoice.kos?.id}`}
              onClick={onClose}
              className="block truncate font-bold text-[var(--jk-ink)] hover:text-[var(--jk-wood-500)]"
            >
              {invoice.kos?.name}
            </Link>
            <p className="flex items-center gap-1 truncate text-[11px] text-[var(--jk-muted)]">
              <FiMapPin className="h-3.5 w-3.5 shrink-0 text-[var(--jk-sage-600)]" aria-hidden="true" />
              <span className="truncate">
                {invoice.kos?.address}, {invoice.kos?.district}
              </span>
            </p>
            <p className="pt-0.5 text-[11px] font-semibold text-[var(--jk-sage-700)]">
              Unit: {invoice.room?.room_number || `Kamar #${invoice.room?.id}`} (
              {invoice.room?.pay_period || 'bulanan'})
            </p>
          </div>
        </div>
      </div>

      {/* Owner Contact */}
      <div className="flex items-center justify-between gap-3 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-3.5 text-xs">
        <div className="min-w-0">
          <span className="jk-label block text-[10px] text-[var(--jk-muted)]">
            Pemilik Kos
          </span>
          <span className="block truncate font-bold text-[var(--jk-ink)]">
            {invoice.owner?.name || 'Bapak/Ibu'}
          </span>
        </div>

        {waUrl && (
          <a
            href={waUrl}
            target="_blank"
            rel="noreferrer"
            className="jk-btn-outline inline-flex min-h-10 shrink-0 items-center gap-1.5 px-3 text-xs font-bold"
          >
            <FiMessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>WhatsApp</span>
          </a>
        )}
      </div>

      {/* Error notification */}
      {payError && (
        <div
          role="alert"
          className="rounded-[12px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-3 text-xs font-semibold text-[var(--jk-danger-text)]"
        >
          {payError}
        </div>
      )}

      {/* Bottom Actions */}
      <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--jk-cream-300)] pt-4">
        <button
          type="button"
          onClick={onClose}
          className="jk-btn-outline min-h-11 px-4 text-xs font-bold"
        >
          Tutup
        </button>

        {isUnpaid && (
          <button
            type="button"
            disabled={paying}
            onClick={handlePayNow}
            className="jk-btn-primary inline-flex min-h-11 items-center gap-2 px-5 text-xs font-bold disabled:opacity-50"
          >
            <FiCreditCard className="h-4 w-4" aria-hidden="true" />
            <span>{paying ? 'Menyiapkan...' : 'Bayar via QRIS Midtrans'}</span>
          </button>
        )}
      </div>
    </div>
  );
}

export default function InvoiceDetailModal({
  isOpen,
  onClose,
  invoice,
  onPaymentInitiated,
}) {
  const createdLabel = invoice?.created_at
    ? `Dibuat pada ${new Date(invoice.created_at).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })}`
    : '';

  return (
    <AnimatedModal
      isOpen={Boolean(isOpen && invoice)}
      onClose={onClose}
      title={invoice ? `Tagihan #${invoice.id}` : 'Detail Tagihan'}
      subtitle={createdLabel}
      maxWidthClass="max-w-lg"
    >
      {invoice && (
        <InvoiceDetailContent
          key={invoice.id}
          invoice={invoice}
          onClose={onClose}
          onPaymentInitiated={onPaymentInitiated}
        />
      )}
    </AnimatedModal>
  );
}
