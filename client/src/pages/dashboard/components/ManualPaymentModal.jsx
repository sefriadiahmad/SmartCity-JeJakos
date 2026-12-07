import { useState } from 'react';
import { FiDollarSign, FiCreditCard, FiCheck } from 'react-icons/fi';
import AnimatedModal from '../../../components/common/AnimatedModal';
import api from '../../../services/api';
import { formatCurrency } from '../../../utils/formatCurrency';

function getTodayDate() {
  return new Date().toISOString().split('T')[0];
}

function ManualPaymentForm({ invoice, onClose, onPaymentRecorded }) {
  const [paymentMethod, setPaymentMethod] = useState('manual');
  const [paymentRef, setPaymentRef] = useState('Tunai diterima langsung oleh pemilik kos');
  const [paidAtDate, setPaidAtDate] = useState(getTodayDate);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const payload = {
        payment_method: paymentMethod,
        payment_ref: paymentRef ? paymentRef.trim() : null,
        paid_at: paidAtDate ? `${paidAtDate} 12:00:00` : null,
      };

      const res = await api.post(`/invoices/${invoice.id}/manual`, payload);
      const updatedInvoice = res.data?.invoice;

      if (onPaymentRecorded) {
        onPaymentRecorded(
          updatedInvoice || { ...invoice, status: 'paid', payment_method: paymentMethod }
        );
      }
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal mencatat pembayaran manual');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 text-left">
      {/* Invoice Summary Box */}
      <div className="space-y-1.5 rounded-[14px] border border-[var(--jk-sage-200)] bg-[var(--jk-sage-50)] p-4 text-xs">
        <div className="flex items-baseline justify-between gap-2 pb-1">
          <span className="font-semibold text-[var(--jk-sage-700)]">Jumlah Tagihan</span>
          <span className="jk-display jk-tabular text-xl font-semibold text-[var(--jk-wood-500)]">
            {formatCurrency(invoice.amount)}
          </span>
        </div>
        <div className="flex justify-between gap-2 border-t border-[var(--jk-sage-200)] pt-2 text-[var(--jk-ink-body)]">
          <span>Penyewa</span>
          <span className="font-bold text-[var(--jk-ink)]">
            {invoice.tenant?.name || 'Penyewa'}
          </span>
        </div>
        <div className="flex justify-between gap-3 text-[var(--jk-ink-body)]">
          <span className="shrink-0">Kamar</span>
          <span className="min-w-0 break-words text-right font-bold text-[var(--jk-ink)]">
            {invoice.room?.room_number || `Kamar #${invoice.room?.id}`} ({invoice.kos?.name})
          </span>
        </div>
        <div className="flex justify-between gap-2 text-[var(--jk-ink-body)]">
          <span>Jatuh Tempo</span>
          <span className="jk-tabular font-semibold">{invoice.due_date}</span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[12px] border border-[var(--jk-danger-fill)]/35 bg-[var(--jk-danger-bg)] p-3 text-xs font-semibold text-[var(--jk-danger-text)]"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Payment Method Selector */}
        <div className="space-y-1.5">
          <span className="block font-bold text-[var(--jk-ink)]">
            Metode Pembayaran yang Diterima{' '}
            <span className="text-[var(--jk-danger-text)]" aria-hidden="true">
              *
            </span>
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={paymentMethod === 'manual'}
              onClick={() => {
                setPaymentMethod('manual');
                setPaymentRef('Tunai diterima langsung oleh pemilik kos');
              }}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] border px-3 text-xs font-bold transition ${
                paymentMethod === 'manual'
                  ? 'border-[var(--jk-sage-700)] bg-[var(--jk-sage-600)] text-white'
                  : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink-body)] hover:border-[var(--jk-cream-border)]'
              }`}
            >
              <FiDollarSign className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Uang Tunai</span>
            </button>

            <button
              type="button"
              aria-pressed={paymentMethod === 'transfer'}
              onClick={() => {
                setPaymentMethod('transfer');
                setPaymentRef('Transfer langsung ke rekening pemilik');
              }}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] border px-3 text-xs font-bold transition ${
                paymentMethod === 'transfer'
                  ? 'border-[var(--jk-sage-700)] bg-[var(--jk-sage-600)] text-white'
                  : 'border-[var(--jk-cream-300)] bg-[var(--jk-cream-100)] text-[var(--jk-ink-body)] hover:border-[var(--jk-cream-border)]'
              }`}
            >
              <FiCreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Transfer Langsung</span>
            </button>
          </div>
        </div>

        {/* Payment Date */}
        <div className="space-y-1.5">
          <label htmlFor="manual-paid-at-date" className="block font-bold text-[var(--jk-ink)]">
            Tanggal Diterima
          </label>
          <input
            id="manual-paid-at-date"
            type="date"
            value={paidAtDate}
            onChange={(e) => setPaidAtDate(e.target.value)}
            className="min-h-11 w-full rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] px-3.5 py-2 text-xs font-medium text-[var(--jk-ink)] focus:border-[var(--jk-sage-600)]"
            required
          />
        </div>

        {/* Reference / Notes */}
        <div className="space-y-1.5">
          <label htmlFor="manual-payment-ref" className="block font-bold text-[var(--jk-ink)]">
            Keterangan / Catatan Bukti Bayar
          </label>
          <textarea
            id="manual-payment-ref"
            rows={2}
            value={paymentRef}
            onChange={(e) => setPaymentRef(e.target.value)}
            maxLength={255}
            placeholder="Contoh: Diterima tunai di kos / Bukti transfer BCA a.n Ari..."
            className="w-full resize-none rounded-[10px] border border-[var(--jk-cream-border)] bg-[var(--jk-cream-100)] px-3.5 py-2.5 text-xs font-medium text-[var(--jk-ink)] placeholder:text-[var(--jk-muted)] focus:border-[var(--jk-sage-600)]"
          />
        </div>

        <p className="text-[11px] leading-relaxed text-[var(--jk-muted)]">
          Menandai tagihan sebagai lunas akan memperbarui status sewa penghuni secara otomatis di sistem.
        </p>

        {/* Submit buttons */}
        <div className="flex items-center justify-end gap-2.5 border-t border-[var(--jk-cream-300)] pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="jk-btn-outline min-h-11 px-4 text-xs font-bold"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="jk-btn-primary inline-flex min-h-11 items-center gap-1.5 px-5 text-xs font-bold disabled:opacity-50"
          >
            <FiCheck className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? 'Menyimpan...' : 'Tandai Lunas'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export default function ManualPaymentModal({
  isOpen,
  onClose,
  invoice,
  onPaymentRecorded,
}) {
  return (
    <AnimatedModal
      isOpen={Boolean(isOpen && invoice)}
      onClose={onClose}
      title="Catat Pembayaran Manual"
      subtitle={invoice ? `Tagihan #${invoice.id}` : ''}
      maxWidthClass="max-w-md"
    >
      {invoice && (
        <ManualPaymentForm
          key={invoice.id}
          invoice={invoice}
          onClose={onClose}
          onPaymentRecorded={onPaymentRecorded}
        />
      )}
    </AnimatedModal>
  );
}
