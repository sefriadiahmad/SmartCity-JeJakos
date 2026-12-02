const InvoiceModel = require('../models/invoice.model');
const BookingModel = require('../models/booking.model');
const MidtransService = require('../services/midtrans.service');
const ReminderService = require('../services/reminder.service');

const InvoiceController = {
  /**
   * GET /api/invoices — list tagihan (filter by role & status) (F-34)
   */
  async listInvoices(req, res, next) {
    try {
      // Auto-sync any accepted or active bookings missing initial invoice
      try {
        await InvoiceModel.syncMissingInvoices();
      } catch (syncErr) {
        console.error('[Invoice] Auto-sync missing invoices error:', syncErr);
      }

      const {
        status,
        booking_id,
        kos_id,
        page = 1,
        limit = 10,
        sort = 'desc',
      } = req.query;

      let tenant_id = null;
      let owner_id = null;

      if (req.user.role === 'pencari') {
        tenant_id = req.user.id;
      } else if (req.user.role === 'pemilik') {
        owner_id = req.user.id;
      } else if (req.user.role === 'admin') {
        if (req.query.tenant_id) tenant_id = parseInt(req.query.tenant_id, 10);
        if (req.query.owner_id) owner_id = parseInt(req.query.owner_id, 10);
      }

      const result = await InvoiceModel.findAll({
        tenant_id,
        owner_id,
        kos_id: kos_id ? parseInt(kos_id, 10) : null,
        booking_id: booking_id ? parseInt(booking_id, 10) : null,
        status: status || null,
        page,
        limit,
        sort,
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/invoices/:id — detail tagihan
   */
  async getInvoiceById(req, res, next) {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: 'ID tagihan tidak valid' });
      }

      const invoice = await InvoiceModel.findById(id);
      if (!invoice) {
        return res.status(404).json({ error: 'Tagihan tidak ditemukan' });
      }

      const isAdmin = req.user.role === 'admin';
      const isTenant = req.user.id === invoice.tenant.id;
      const isOwner = req.user.id === invoice.owner.id;

      if (!isAdmin && !isTenant && !isOwner) {
        return res.status(403).json({
          error: 'Akses ditolak. Anda tidak memiliki akses ke tagihan ini',
        });
      }

      res.json({ invoice });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/invoices/:id/pay — [pencari] siapkan pembayaran via gateway Midtrans QRIS (F-32)
   */
  async payInvoice(req, res, next) {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: 'ID tagihan tidak valid' });
      }

      const invoice = await InvoiceModel.findById(id);
      if (!invoice) {
        return res.status(404).json({ error: 'Tagihan tidak ditemukan' });
      }

      const isAdmin = req.user.role === 'admin';
      const isTenant = req.user.id === invoice.tenant.id;

      if (!isAdmin && !isTenant) {
        return res.status(403).json({
          error: 'Akses ditolak. Hanya penyewa terkait yang dapat membayar tagihan ini',
        });
      }

      if (invoice.status === 'paid') {
        return res.status(400).json({
          error: 'Tagihan ini sudah lunas',
        });
      }

      const snapData = await MidtransService.createSnapTransaction(invoice);

      res.json({
        message: 'Transaksi Midtrans berhasil disiapkan',
        invoice_id: invoice.id,
        amount: invoice.amount,
        ...snapData,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/invoices/:id/simulate-pay — [pencari, admin] simulasi bayar lunas langsung (mode mock/sandbox)
   */
  async simulatePayment(req, res, next) {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: 'ID tagihan tidak valid' });
      }

      const invoice = await InvoiceModel.findById(id);
      if (!invoice) {
        return res.status(404).json({ error: 'Tagihan tidak ditemukan' });
      }

      const isAdmin = req.user.role === 'admin';
      const isTenant = req.user.id === invoice.tenant.id;

      if (!isAdmin && !isTenant) {
        return res.status(403).json({
          error: 'Akses ditolak. Hanya penyewa terkait yang dapat membayar tagihan ini',
        });
      }

      if (invoice.status === 'paid') {
        return res.status(400).json({
          error: 'Tagihan ini sudah lunas',
        });
      }

      const { payment_method = 'qris' } = req.body;
      const ref = `SIM-${payment_method.toUpperCase()}-${Date.now()}`;
      const paidAt = new Date();

      await InvoiceModel.updateStatus(invoice.id, {
        status: 'paid',
        payment_method,
        payment_ref: ref,
        paid_at: paidAt,
      });

      // Update associated booking to active
      if (invoice.booking_id) {
        const booking = await BookingModel.findById(invoice.booking_id);
        if (booking && (booking.status === 'accepted' || booking.status === 'pending')) {
          await BookingModel.recordActiveTenant(
            booking.id,
            `Pembayaran sewa lunas via Simulasi (${payment_method.toUpperCase()})`
          );
        }
      }

      const updated = await InvoiceModel.findById(invoice.id);

      res.json({
        message: 'Pembayaran berhasil disimulasikan lunas! Tagihan telah lunas.',
        invoice: updated,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/invoices/:id/manual — [pemilik, admin] catat bayar manual (F-33, F-30)
   */
  async recordManualPayment(req, res, next) {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: 'ID tagihan tidak valid' });
      }

      const invoice = await InvoiceModel.findById(id);
      if (!invoice) {
        return res.status(404).json({ error: 'Tagihan tidak ditemukan' });
      }

      const isAdmin = req.user.role === 'admin';
      const isOwner = req.user.id === invoice.owner.id;

      if (!isAdmin && !isOwner) {
        return res.status(403).json({
          error: 'Akses ditolak. Anda bukan pemilik kos dari tagihan ini',
        });
      }

      if (invoice.status === 'paid') {
        return res.status(400).json({
          error: 'Tagihan ini sudah lunas dan tidak dapat diubah',
        });
      }
      if (invoice.status === 'cancelled') {
        return res.status(400).json({
          error: 'Tagihan yang dibatalkan tidak dapat dibayar',
        });
      }

      const {
        payment_method = 'manual',
        payment_ref = null,
        paid_at = null,
        paid_amount: inputPaidAmount,
      } = req.body;

      const totalAmount = parseFloat(invoice.amount);
      const alreadyPaid = parseFloat(invoice.paid_amount || 0);
      const addedAmount = inputPaidAmount !== undefined && inputPaidAmount !== '' && inputPaidAmount !== null
        ? parseFloat(inputPaidAmount)
        : (totalAmount - alreadyPaid);

      if (isNaN(addedAmount) || addedAmount <= 0) {
        return res.status(400).json({ error: 'Nominal pembayaran harus lebih dari 0' });
      }
      if (alreadyPaid + addedAmount > totalAmount + 0.01) {
        return res.status(400).json({ error: 'Total pembayaran tidak boleh melebihi nilai tagihan' });
      }

      const newPaidAmount = Math.min(totalAmount, alreadyPaid + addedAmount);
      const nextStatus = newPaidAmount >= totalAmount - 0.01 ? 'paid' : 'partial';

      const allowedMethods = ['manual', 'transfer'];
      const chosenMethod = allowedMethods.includes(payment_method) ? payment_method : 'manual';
      const defaultRef = `Pembayaran manual dikonfirmasi oleh ${req.user.name || 'pemilik kos'}`;
      const chosenRef = payment_ref ? payment_ref.trim() : defaultRef;
      const proofUrl = req.file ? `/uploads/${req.file.filename}` : null;
      const paymentDate = nextStatus === 'paid' ? (paid_at || new Date()) : null;

      await InvoiceModel.updateStatus(invoice.id, {
        status: nextStatus,
        payment_method: chosenMethod,
        payment_ref: chosenRef,
        proof_url: proofUrl,
        paid_amount: newPaidAmount,
        paid_at: paymentDate,
      });

      // F-30: Catat penghuni aktif setelah pemesanan diterima & dibayar
      if (nextStatus === 'paid' && invoice.booking_id) {
        const booking = await BookingModel.findById(invoice.booking_id);
        if (booking && (booking.status === 'accepted' || booking.status === 'pending')) {
          await BookingModel.recordActiveTenant(
            booking.id,
            `Pembayaran manual dikonfirmasi oleh pemilik (${chosenMethod})`
          );
        }
      }

      const updated = await InvoiceModel.findById(invoice.id);

      res.json({
        message: nextStatus === 'paid'
          ? 'Pembayaran manual berhasil dicatat lunas'
          : 'Pembayaran sebagian berhasil dicatat',
        invoice: updated,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/invoices/generate — [admin] trigger pemrosesan tagihan berulang manual (F-31)
   */
  async triggerGenerate(req, res, next) {
    try {
      const result = await InvoiceModel.generateRecurringInvoices();
      res.json({
        message: 'Pemrosesan tagihan berulang selesai',
        count: result.count,
        generated: result.generated,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/invoices/:id/remind — [pemilik, admin] kirim pengingat tagihan manual ke penyewa (F-35)
   */
  async sendSingleReminder(req, res, next) {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: 'ID tagihan tidak valid' });
      }

      const invoice = await InvoiceModel.findById(id);
      if (!invoice) {
        return res.status(404).json({ error: 'Tagihan tidak ditemukan' });
      }

      const isAdmin = req.user.role === 'admin';
      const isOwner = req.user.id === invoice.owner.id;

      if (!isAdmin && !isOwner) {
        return res.status(403).json({
          error: 'Akses ditolak. Anda bukan pemilik kos dari tagihan ini',
        });
      }

      if (invoice.status === 'paid') {
        return res.status(400).json({
          error: 'Tagihan ini sudah lunas, tidak memerlukan pengingat',
        });
      }

      const { note } = req.body || {};
      const io = req.app.get('io') || null;

      const result = await ReminderService.sendReminderForInvoice(invoice, io, {
        isManual: true,
        customNote: note ? note.trim() : null,
      });

      res.json({
        message: 'Pengingat tagihan berhasil dikirimkan',
        reminder: result,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/invoices/reminders/process — [admin] proses seluruh pengingat tagihan (F-35)
   */
  async triggerReminders(req, res, next) {
    try {
      const io = req.app.get('io') || null;
      const result = await ReminderService.processAllReminders(io);
      res.json({
        message: 'Pemrosesan pengingat tagihan selesai',
        ...result,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/invoices/manual-create — [pemilik, admin] terbitkan tagihan tambahan/manual (M5.2)
   */
  async createManualInvoice(req, res, next) {
    try {
      const { booking_id, amount, due_date, invoice_type = 'additional', description } = req.body;
      const bookingId = parseInt(booking_id, 10);
      const parsedAmount = parseFloat(amount);

      if (isNaN(bookingId) || isNaN(parsedAmount) || parsedAmount <= 0 || !due_date) {
        return res.status(400).json({ error: 'Data tagihan tidak lengkap atau nominal tidak valid' });
      }

      const booking = await BookingModel.findById(bookingId);
      if (!booking) return res.status(404).json({ error: 'Data sewa tidak ditemukan' });

      if (req.user.role !== 'admin' && booking.owner.id !== req.user.id) {
        return res.status(403).json({ error: 'Akses ditolak. Anda bukan pemilik kos terkait' });
      }

      const allowedTypes = ['rent', 'additional', 'adjustment'];
      const resolvedType = allowedTypes.includes(invoice_type) ? invoice_type : 'additional';

      const invId = await InvoiceModel.create({
        booking_id: bookingId,
        invoice_type: resolvedType,
        description: description ? description.trim() : 'Tagihan tambahan',
        amount: parsedAmount,
        due_date,
        status: 'unpaid',
      });

      const invoice = await InvoiceModel.findById(invId);
      res.status(201).json({ message: 'Tagihan berhasil diterbitkan', invoice });
    } catch (err) {
      next(err);
    }
  },

  /**
   * PUT /api/invoices/:id/cancel — [pemilik, admin] batalkan tagihan yang belum lunas (§9.3, BR-07)
   */
  async cancelInvoice(req, res, next) {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) return res.status(400).json({ error: 'ID tagihan tidak valid' });

      const invoice = await InvoiceModel.findById(id);
      if (!invoice) return res.status(404).json({ error: 'Tagihan tidak ditemukan' });

      if (req.user.role !== 'admin' && invoice.owner.id !== req.user.id) {
        return res.status(403).json({ error: 'Akses ditolak' });
      }

      if (invoice.status === 'paid') {
        return res.status(400).json({ error: 'Tagihan berstatus lunas tidak dapat dibatalkan (BR-07)' });
      }
      if (invoice.status === 'cancelled') {
        return res.status(400).json({ error: 'Tagihan sudah dibatalkan' });
      }

      const reason = req.body?.reason?.trim();
      if (!reason || reason.length < 3) {
        return res.status(400).json({ error: 'Alasan pembatalan wajib diisi minimal 3 karakter' });
      }

      await InvoiceModel.updateStatus(id, { status: 'cancelled', cancel_reason: reason });
      const updated = await InvoiceModel.findById(id);
      res.json({ message: 'Tagihan berhasil dibatalkan', invoice: updated });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = InvoiceController;
