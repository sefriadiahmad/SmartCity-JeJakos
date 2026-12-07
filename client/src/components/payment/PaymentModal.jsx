import { useState } from 'react';
import {
  FiCheck,
  FiSmartphone,
  FiExternalLink,
  FiRefreshCw,
  FiZap,
} from 'react-icons/fi';
import { BsQrCode } from 'react-icons/bs';
import AnimatedModal from '../common/AnimatedModal';
import api from '../../services/api';
import { formatCurrency } from '../../utils/formatCurrency';

const PAYMENT_METHODS = [
  { id: 'qris', label: 'QRIS' },
  { id: 'gopay', label: 'GoPay' },
  { id: 'transfer', label: 'Transfer' },
];

function PaymentModalContent({ onClose, paymentData, onPaymentSuccess }) {
  const [checking, setChecking] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState('unpaid');
  const [statusMessage, setStatusMessage] = useState('');
  const [selectedMethod, setSelectedMethod] = useState('qris');

  const invoice = paymentData?.invoice;
  const redirectUrl = paymentData?.redirect_url;
  const orderId = paymentData?.order_id;
  const amount = paymentData?.amount || invoice?.amount;
  const isMock = Boolean(paymentData?.is_mock || !redirectUrl);

  const handleOpenGateway = () => {
    if (redirectUrl && !isMock) {
      window.open(redirectUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleCheckStatus = async () => {
    if (!invoice?.id) return;
    setChecking(true);
    setStatusMessage('');
    try {
      const res = await api.get(`/invoices/${invoice.id}`);
      const latestInvoice = res.data?.invoice;

      if (latestInvoice?.status === 'paid') {
        setPaymentStatus('paid');
        setStatusMessage('Pembayaran berhasil dikonfirmasi. Tagihan Anda telah lunas.');
        if (onPaymentSuccess) {
          onPaymentSuccess(latestInvoice);
        }
      } else {
        setStatusMessage('Pembayaran belum diterima. Silakan selesaikan pembayaran.');
      }
    } catch {
      setStatusMessage('Gagal memeriksa status pembayaran. Silakan coba lagi.');
    } finally {
      setChecking(false);
    }
  };

  const handleSimulatePayment = async () => {
    if (!invoice?.id) return;
    setSimulating(true);
    setStatusMessage('');
    try {
      const res = await api.post(`/invoices/${invoice.id}/simulate-pay`, {
        payment_method: selectedMethod,
      });

      setPaymentStatus('paid');
      setStatusMessage(
        'Pembayaran simulasi berhasil. Tagihan otomatis tercatat lunas dan status sewa aktif.'
      );

      if (onPaymentSuccess && res.data?.invoice) {
        onPaymentSuccess(res.data.invoice);
      }
    } catch {
      try {
        const currentOrderId = orderId || `INV-${invoice.id}-${Date.now()}`;
        await api.post('/payments/callback', {
          order_id: currentOrderId,
          status_code: '200',
          gross_amount: String(amount || invoice.amount),
          transaction_status: 'settlement',
          payment_type: selectedMethod,
          transaction_id: `mock-trx-${Date.now()}`,
          settlement_time: new Date().toISOString().slice(0, 19).replace('T', ' '),
        });
        setPaymentStatus('paid');
        setStatusMessage('Pembayaran sandbox berhasil dikonfirmasi lunas.');
        const fresh = await api.get(`/invoices/${invoice.id}`);
        if (onPaymentSuccess && fresh.data?.invoice) {
          onPaymentSuccess(fresh.data.invoice);
        }
      } catch (innerErr) {
        setStatusMessage(
          innerErr.response?.data?.error || 'Gagal memproses pembayaran simulasi'
        );
      }
    } finally {
      setSimulating(false);
    }
  };

  if (paymentStatus === 'paid') {
    return (
      <div className="space-y-4 py-2 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[var(--jk-sage-border)] bg-[var(--jk-sage-100)] text-[var(--jk-sage-700)]">
          <FiCheck className="h-8 w-8" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h3 className="jk-display text-xl font-semibold text-[var(--jk-ink)]">
            Pembayaran Berhasil
          </h3>
          <p className="mx-auto max-w-sm text-xs leading-relaxed text-[var(--jk-muted)]">
            {statusMessage || 'Tagihan sewa kamar Anda telah lunas terbayar.'}
          </p>
        </div>

        <div className="space-y-2 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-4 text-left text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-[var(--jk-muted)]">Total Dibayar</span>
            <span className="jk-tabular font-bold text-[var(--jk-wood-500)]">
              {formatCurrency(amount)}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[var(--jk-muted)]">Metode</span>
            <span className="font-bold uppercase text-[var(--jk-ink)]">{selectedMethod}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[var(--jk-muted)]">Status</span>
            <span className="font-bold text-[var(--jk-sage-700)]">Lunas (Paid)</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="jk-btn-primary min-h-11 w-full text-xs font-bold"
        >
          Selesai &amp; Tutup
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-left">
      {/* Amount Box */}
      <div className="space-y-1 rounded-[14px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-50)] p-4 text-center">
        <span className="jk-label block text-[10px] text-[var(--jk-sage-700)]">
          Total yang Harus Dibayar
        </span>
        <span className="jk-display jk-tabular block text-2xl font-semibold text-[var(--jk-wood-500)] sm:text-3xl">
          {formatCurrency(amount)}
        </span>
        <span className="block pt-0.5 text-xs font-semibold text-[var(--jk-ink-body)]">
          {invoice?.kos?.name}
          {invoice?.room?.room_number ? `, ${invoice.room.room_number}` : ', Kamar Pilihan'}
        </span>
      </div>

      {/* Method Selector */}
      <div className="space-y-2">
        <span className="jk-label block text-[11px] text-[var(--jk-muted)]">
          Pilih Metode Pembayaran
        </span>
        <div className="grid grid-cols-3 gap-2 text-xs" role="radiogroup" aria-label="Metode Pembayaran">
          {PAYMENT_METHODS.map((m) => {
            const active = selectedMethod === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSelectedMethod(m.id)}
                className={`min-h-11 rounded-[10px] border px-2 font-bold transition ${
                  active
                    ? 'border-[var(--jk-sage-700)] bg-[var(--jk-sage-600)] text-white'
                    : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink-body)] hover:border-[var(--jk-cream-border)]'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* QRIS High-Contrast Card */}
      {selectedMethod === 'qris' ? (
        <div className="space-y-2.5 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-4 text-center">
          <div className="inline-flex items-center justify-center rounded-[14px] border border-[var(--jk-cream-border)] bg-white p-3.5 shadow-[var(--jk-shadow-sm)]">
            <BsQrCode className="h-24 w-24 text-[#1F2D1A]" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold text-[var(--jk-ink)]">QRIS JeJakos Standar</p>
            <p className="mt-0.5 text-[11px] text-[var(--jk-muted)]">
              Dapat dipindai dengan BCA Mobile, Livin, GoPay, OVO, ShopeePay, atau DANA
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2 rounded-[14px] border border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] p-4 text-xs text-[var(--jk-ink-body)]">
          <div className="flex justify-between gap-2">
            <span className="text-[var(--jk-muted)]">Nomor Rekening / VA:</span>
            <span className="jk-tabular font-mono font-bold text-[var(--jk-ink)]">
              8801 0812 3456 7890
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[var(--jk-muted)]">Atas Nama:</span>
            <span className="text-right font-semibold text-[var(--jk-ink)]">
              JeJakos Jambi ({invoice?.kos?.name})
            </span>
          </div>
        </div>
      )}

      {/* Status message notice */}
      {statusMessage && (
        <div
          role="status"
          className="rounded-[12px] border border-[var(--jk-warn-fill)]/35 bg-[var(--jk-warn-bg)] p-3 text-xs font-semibold text-[var(--jk-warn-text)]"
        >
          {statusMessage}
        </div>
      )}

      {/* Action Buttons */}
      <div className="space-y-2 pt-1">
        {!isMock && redirectUrl && (
          <button
            type="button"
            onClick={handleOpenGateway}
            className="jk-btn-secondary flex min-h-11 w-full items-center justify-center gap-2 px-4 text-xs font-bold"
          >
            <FiSmartphone className="h-4 w-4" aria-hidden="true" />
            <span>Buka Midtrans Snap Payment</span>
            <FiExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          disabled={simulating}
          onClick={handleSimulatePayment}
          className="jk-btn-primary flex min-h-11 w-full items-center justify-center gap-2 px-4 text-xs font-bold disabled:opacity-50"
        >
          <FiZap className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="jk-tabular">
            {simulating
              ? 'Memproses Pembayaran...'
              : `Bayar Sekarang (${formatCurrency(amount)}) · Simulasi Lunas`}
          </span>
        </button>

        <button
          type="button"
          disabled={checking}
          onClick={handleCheckStatus}
          className="jk-btn-outline flex min-h-11 w-full items-center justify-center gap-2 px-4 text-xs font-semibold disabled:opacity-50"
        >
          <FiRefreshCw
            className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{checking ? 'Memeriksa...' : 'Cek Status Pembayaran'}</span>
        </button>
      </div>
    </div>
  );
}

export default function PaymentModal({
  isOpen,
  onClose,
  paymentData,
  onPaymentSuccess,
}) {
  const isMock = Boolean(paymentData?.is_mock || !paymentData?.redirect_url);

  return (
    <AnimatedModal
      isOpen={Boolean(isOpen && paymentData)}
      onClose={onClose}
      title="Pembayaran Tagihan Sewa"
      subtitle={isMock ? 'Simulasi Gateway QRIS (Sandbox Demo)' : 'Midtrans Gateway (QRIS)'}
      maxWidthClass="max-w-md"
    >
      {paymentData && (
        <PaymentModalContent
          key={`${paymentData.invoice?.id}_${paymentData.order_id || 'pay'}`}
          onClose={onClose}
          paymentData={paymentData}
          onPaymentSuccess={onPaymentSuccess}
        />
      )}
    </AnimatedModal>
  );
}
