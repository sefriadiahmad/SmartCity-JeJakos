const db = require('../config/db');
const MitraModel = require('../models/mitra.model');
const RoomModel = require('../models/room.model');
const BookingModel = require('../models/booking.model');
const InvoiceModel = require('../models/invoice.model');

const MitraController = {
  async getOverview(req, res, next) {
    try {
      const overview = await MitraModel.getOverview(req.user.id);
      res.json(overview);
    } catch (err) {
      next(err);
    }
  },

  async getProfile(req, res, next) {
    try {
      const profile = await MitraModel.getOrCreateProfile(req.user.id);
      res.json({ profile });
    } catch (err) {
      next(err);
    }
  },

  async updateProfile(req, res, next) {
    try {
      const profile = await MitraModel.updateProfile(req.user.id, req.body);
      res.json({ message: 'Profil usaha mitra berhasil diperbarui', profile });
    } catch (err) {
      next(err);
    }
  },

  async uploadDocument(req, res, next) {
    try {
      if (!req.file && !req.body.file_url) {
        return res.status(400).json({ error: 'Berkas dokumen wajib diunggah' });
      }
      const fileUrl = req.file ? `/uploads/${req.file.filename}` : req.body.file_url;
      const doc = await MitraModel.addDocument(req.user.id, {
        doc_type: req.body.doc_type || 'ktp',
        doc_label: req.body.doc_label || null,
        file_url: fileUrl,
      });
      res.status(201).json({ message: 'Dokumen verifikasi berhasil diunggah', document: doc });
    } catch (err) {
      next(err);
    }
  },

  async deleteDocument(req, res, next) {
    try {
      const docId = parseInt(req.params.docId, 10);
      if (isNaN(docId)) return res.status(400).json({ error: 'ID dokumen tidak valid' });
      const deleted = await MitraModel.deleteDocument(req.user.id, docId);
      if (!deleted) return res.status(404).json({ error: 'Dokumen tidak ditemukan' });
      res.json({ message: 'Dokumen berhasil dihapus' });
    } catch (err) {
      next(err);
    }
  },

  async resubmitVerification(req, res, next) {
    try {
      const profile = await MitraModel.resubmitVerification(req.user.id);
      res.json({ message: 'Pengajuan verifikasi ulang berhasil dikirim ke admin', profile });
    } catch (err) {
      next(err);
    }
  },

  // M4.2–M4.5: Daftar penghuni & riwayat sewa (platform + manual)
  async listTenants(req, res, next) {
    try {
      const { kos_id, status, source, search } = req.query;
      const where = ["k.owner_id = ?", "b.status IN ('active', 'completed', 'accepted')"];
      const params = [req.user.id];

      if (kos_id) {
        where.push('k.id = ?');
        params.push(parseInt(kos_id, 10));
      }
      if (status) {
        where.push('b.status = ?');
        params.push(status);
      }
      if (source) {
        where.push('b.source = ?');
        params.push(source);
      }
      if (search && search.trim()) {
        where.push('(COALESCE(u.name, b.manual_tenant_name) LIKE ? OR COALESCE(u.phone, b.manual_tenant_phone) LIKE ? OR r.room_number LIKE ? OR k.name LIKE ?)');
        const term = `%${search.trim()}%`;
        params.push(term, term, term, term);
      }

      const [rows] = await db.execute(
        `SELECT b.id, b.room_id, b.tenant_id, b.status, b.source,
                b.check_in_date, b.check_out_date, b.notes, b.end_reason,
                b.manual_tenant_name, b.manual_tenant_phone, b.created_at,
                COALESCE(u.name, b.manual_tenant_name) AS tenant_name,
                COALESCE(u.phone, b.manual_tenant_phone) AS tenant_phone,
                u.email AS tenant_email, u.photo_url AS tenant_photo,
                r.room_number, r.price AS room_price, r.pay_period,
                k.id AS kos_id, k.name AS kos_name,
                (SELECT COUNT(*) FROM invoices i WHERE i.booking_id = b.id AND i.status IN ('unpaid', 'partial', 'overdue')) AS unpaid_invoices_count
         FROM bookings b
         JOIN rooms r ON b.room_id = r.id
         JOIN kos k ON r.kos_id = k.id
         LEFT JOIN users u ON b.tenant_id = u.id
         WHERE ${where.join(' AND ')}
         ORDER BY FIELD(b.status, 'active', 'accepted', 'completed'), b.created_at DESC`,
        params
      );

      const tenants = rows.map((row) => ({
        ...row,
        room_price: parseFloat(row.room_price),
        check_in_date: BookingModel.formatDate(row.check_in_date),
        check_out_date: BookingModel.formatDate(row.check_out_date),
        unpaid_invoices_count: Number(row.unpaid_invoices_count || 0),
      }));

      res.json({ tenants });
    } catch (err) {
      next(err);
    }
  },

  // M4.3: Pencatatan sewa manual (penghuni offline)
  async createManualTenancy(req, res, next) {
    try {
      const {
        room_id,
        tenant_name,
        tenant_phone,
        check_in_date,
        check_out_date,
        notes,
        create_initial_invoice = true,
        invoice_paid = false,
      } = req.body;

      const roomId = parseInt(room_id, 10);
      const room = await RoomModel.findById(roomId);
      if (!room) return res.status(404).json({ error: 'Kamar tidak ditemukan' });
      if (room.owner_id !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Akses ditolak. Kamar bukan milik kos Anda' });
      }
      if (!room.is_available) {
        return res.status(400).json({ error: 'Kamar sedang terisi atau tidak tersedia' });
      }

      const conn = await db.getConnection();
      try {
        await conn.beginTransaction();

        const [ins] = await conn.execute(
          `INSERT INTO bookings (room_id, tenant_id, manual_tenant_name, manual_tenant_phone, status, source, check_in_date, check_out_date, notes)
           VALUES (?, NULL, ?, ?, 'active', 'manual', ?, ?, ?)`,
          [roomId, tenant_name.trim(), tenant_phone?.trim() || null, check_in_date, check_out_date || null, notes?.trim() || 'Pencatatan sewa manual oleh pemilik']
        );
        const bookingId = ins.insertId;

        await conn.execute(
          "UPDATE rooms SET is_available = 0, room_status = 'occupied' WHERE id = ?",
          [roomId]
        );

        if (create_initial_invoice) {
          const invStatus = invoice_paid ? 'paid' : 'unpaid';
          const paidAmount = invoice_paid ? room.price : 0;
          await conn.execute(
            `INSERT INTO invoices (booking_id, invoice_type, description, amount, paid_amount, due_date, status, payment_method, payment_ref, paid_at)
             VALUES (?, 'rent', ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              bookingId,
              `Sewa awal ${room.room_number || 'kamar'}`,
              room.price,
              paidAmount,
              check_in_date,
              invStatus,
              invoice_paid ? 'manual' : null,
              invoice_paid ? 'Dicatat lunas saat pendaftaran manual' : null,
              invoice_paid ? new Date() : null,
            ]
          );
        }

        await conn.commit();
        res.status(201).json({
          message: 'Penghuni manual berhasil dicatat dan status kamar diperbarui',
          booking_id: bookingId,
        });
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    } catch (err) {
      next(err);
    }
  },

  // M4.4: Perpanjang sewa
  async extendTenancy(req, res, next) {
    try {
      const bookingId = parseInt(req.params.bookingId, 10);
      const { new_check_out_date, notes, create_invoice = true } = req.body;

      const [rows] = await db.execute(
        `SELECT b.*, k.owner_id, r.price, r.room_number
         FROM bookings b
         JOIN rooms r ON b.room_id = r.id
         JOIN kos k ON r.kos_id = k.id
         WHERE b.id = ? LIMIT 1`,
        [bookingId]
      );
      const booking = rows[0];
      if (!booking) return res.status(404).json({ error: 'Data sewa tidak ditemukan' });
      if (booking.owner_id !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Akses ditolak' });
      }
      if (booking.status !== 'active') {
        return res.status(400).json({ error: 'Hanya sewa berstatus aktif yang dapat diperpanjang' });
      }

      const updatedNotes = [booking.notes, notes ? `[Perpanjangan s.d. ${new_check_out_date}] ${notes}` : `[Perpanjangan s.d. ${new_check_out_date}]`]
        .filter(Boolean)
        .join(' | ');

      await db.execute(
        'UPDATE bookings SET check_out_date = ?, notes = ? WHERE id = ?',
        [new_check_out_date, updatedNotes, bookingId]
      );

      if (create_invoice) {
        await InvoiceModel.create({
          booking_id: bookingId,
          amount: parseFloat(booking.price),
          due_date: new_check_out_date,
          status: 'unpaid',
          invoice_type: 'rent',
          description: `Perpanjangan sewa ${booking.room_number || 'kamar'}`,
        });
      }

      res.json({ message: 'Masa sewa berhasil diperpanjang' });
    } catch (err) {
      next(err);
    }
  },

  // M4.4: Akhiri sewa (tanggal efektif + alasan -> kamar tersedia kembali)
  async terminateTenancy(req, res, next) {
    try {
      const bookingId = parseInt(req.params.bookingId, 10);
      const { effective_date, reason } = req.body;

      const [rows] = await db.execute(
        `SELECT b.*, k.owner_id
         FROM bookings b
         JOIN rooms r ON b.room_id = r.id
         JOIN kos k ON r.kos_id = k.id
         WHERE b.id = ? LIMIT 1`,
        [bookingId]
      );
      const booking = rows[0];
      if (!booking) return res.status(404).json({ error: 'Data sewa tidak ditemukan' });
      if (booking.owner_id !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Akses ditolak' });
      }
      if (!['active', 'accepted'].includes(booking.status)) {
        return res.status(400).json({ error: 'Sewa sudah selesai atau dibatalkan' });
      }

      const conn = await db.getConnection();
      try {
        await conn.beginTransaction();
        await conn.execute(
          `UPDATE bookings SET status = 'completed', check_out_date = ?, end_reason = ? WHERE id = ?`,
          [effective_date || BookingModel.formatDate(new Date()), reason?.trim() || 'Sewa diakhiri oleh pemilik', bookingId]
        );
        await conn.execute(
          "UPDATE rooms SET is_available = 1, room_status = 'available' WHERE id = ?",
          [booking.room_id]
        );
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }

      res.json({ message: 'Sewa telah diakhiri dan kamar kembali tersedia' });
    } catch (err) {
      next(err);
    }
  },

  // M7.1–M7.3: Ulasan & Reputasi Mitra
  async listReviews(req, res, next) {
    try {
      const { kos_id, rating, replied } = req.query;
      const result = await MitraModel.getMitraReviews(req.user.id, { kos_id, rating, replied });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async replyReview(req, res, next) {
    try {
      const reviewId = parseInt(req.params.id, 10);
      const { reply } = req.body;
      const updated = await MitraModel.replyReview(reviewId, req.user.id, reply);
      res.json({ message: 'Tanggapan ulasan berhasil dipublikasikan', review: updated });
    } catch (err) {
      next(err);
    }
  },

  async reportReview(req, res, next) {
    try {
      const reviewId = parseInt(req.params.id, 10);
      const { reason, description } = req.body;
      const reportId = await MitraModel.reportReview(reviewId, req.user.id, { reason, description });
      res.status(201).json({ message: 'Laporan ulasan telah dikirim ke admin untuk dimoderasi', report_id: reportId });
    } catch (err) {
      next(err);
    }
  },

  // M9: Langganan Mitra
  async getSubscription(req, res, next) {
    try {
      const [plans, subscription, invoices] = await Promise.all([
        MitraModel.getPlans(),
        MitraModel.getOrInitSubscription(req.user.id),
        MitraModel.getSubscriptionInvoices(req.user.id),
      ]);
      res.json({ plans, subscription, invoices });
    } catch (err) {
      next(err);
    }
  },

  async checkoutSubscription(req, res, next) {
    try {
      const { plan_slug, payment_method } = req.body;
      const result = await MitraModel.checkoutSubscription(req.user.id, { plan_slug, payment_method });
      res.json({
        message: 'Pembayaran paket (mode uji) berhasil dikonfirmasi dan paket langsung aktif',
        ...result,
      });
    } catch (err) {
      next(err);
    }
  },

  // M10.1: Notifikasi
  async getNotifications(req, res, next) {
    try {
      const data = await MitraModel.getNotifications(req.user.id, req.query.limit || 20);
      res.json(data);
    } catch (err) {
      next(err);
    }
  },

  async markNotificationsRead(req, res, next) {
    try {
      await MitraModel.markNotificationsRead(req.user.id, req.body?.ids || null);
      res.json({ message: 'Notifikasi ditandai sudah dibaca' });
    } catch (err) {
      next(err);
    }
  },

  // M8.3 / M9.6 / BR-04: Ekspor data penghuni & tagihan
  async exportData(req, res, next) {
    try {
      const data = await MitraModel.getExportData(req.user.id);
      res.json(data);
    } catch (err) {
      next(err);
    }
  },
};

module.exports = MitraController;
