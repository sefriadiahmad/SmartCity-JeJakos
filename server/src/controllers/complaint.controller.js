const BookingModel = require('../models/booking.model');
const ComplaintModel = require('../models/complaint.model');

const ADMIN_COMPLAINT_CATEGORIES = [
  'Akun & Login',
  'Pembayaran & Tagihan',
  'Laporan Listing Kos',
  'Kendala Teknis',
  'Lainnya',
];

function canAccess(user, complaint) {
  if (user.role === 'admin') return true;
  if (user.id === complaint.user_id) return true;
  if (complaint.target === 'owner' && complaint.booking && user.id === complaint.booking.owner_id) {
    return true;
  }
  return false;
}

const ComplaintController = {
  async createComplaint(req, res, next) {
    try {
      if (req.user.role === 'admin') {
        return res
          .status(403)
          .json({ error: 'Akses ditolak. Admin hanya berfungsi memantau pengaduan' });
      }

      const target = req.body.target === 'admin' ? 'admin' : 'owner';

      if (target === 'admin') {
        const rawCategory = req.body.category ? req.body.category.trim() : 'Lainnya';
        const category = ADMIN_COMPLAINT_CATEGORIES.includes(rawCategory)
          ? rawCategory
          : 'Lainnya';

        const complaintId = await ComplaintModel.create({
          booking_id: null,
          target: 'admin',
          category,
          user_id: req.user.id,
          subject: req.body.subject.trim(),
          description: req.body.description.trim(),
        });
        const complaint = await ComplaintModel.findById(complaintId);
        return res.status(201).json({ message: 'Pengaduan ke Admin berhasil dikirim', complaint });
      }

      // target === 'owner'
      if (!req.body.booking_id) {
        return res
          .status(400)
          .json({ error: 'ID pemesanan wajib diisi untuk pengaduan ke pemilik kos' });
      }
      const bookingId = parseInt(req.body.booking_id, 10);
      if (isNaN(bookingId)) {
        return res.status(400).json({ error: 'ID pemesanan tidak valid' });
      }

      const booking = await BookingModel.findById(bookingId);
      if (!booking) return res.status(404).json({ error: 'Pemesanan tidak ditemukan' });
      if (booking.tenant_id !== req.user.id) {
        return res
          .status(403)
          .json({ error: 'Akses ditolak. Hanya penghuni terkait yang dapat membuat pengaduan' });
      }
      if (booking.status !== 'active') {
        return res.status(400).json({ error: 'Pengaduan hanya dapat dibuat untuk hunian aktif' });
      }

      const complaintId = await ComplaintModel.create({
        booking_id: bookingId,
        target: 'owner',
        category: null,
        user_id: req.user.id,
        subject: req.body.subject.trim(),
        description: req.body.description.trim(),
      });
      const complaint = await ComplaintModel.findById(complaintId);
      return res.status(201).json({ message: 'Pengaduan berhasil dibuat', complaint });
    } catch (err) {
      next(err);
    }
  },

  async listComplaints(req, res, next) {
    try {
      const { target, status, flow, search, q, page = 1, limit = 10 } = req.query;
      const normalizedTarget = target === 'owner' || target === 'admin' ? target : null;
      const normalizedFlow = flow === 'incoming' || flow === 'outgoing' ? flow : null;
      const searchText = search || q || null;

      if (req.user.role === 'pencari') {
        const result = await ComplaintModel.findAll({
          user_id: req.user.id,
          target: normalizedTarget,
          status: status || null,
          flow: normalizedFlow,
          search: searchText,
          page,
          limit,
        });
        return res.json(result);
      }

      if (req.user.role === 'pemilik') {
        if (normalizedTarget === 'admin') {
          const result = await ComplaintModel.findAll({
            user_id: req.user.id,
            target: 'admin',
            status: status || null,
            flow: normalizedFlow,
            search: searchText,
            page,
            limit,
          });
          return res.json(result);
        }

        const result = await ComplaintModel.findAll({
          owner_id: req.user.id,
          target: 'owner',
          status: status || null,
          flow: normalizedFlow,
          search: searchText,
          page,
          limit,
        });
        return res.json(result);
      }

      // Admin: read-only monitoring across all targets
      const tenant_id = req.query.tenant_id ? parseInt(req.query.tenant_id, 10) : null;
      const owner_id = req.query.owner_id ? parseInt(req.query.owner_id, 10) : null;
      const result = await ComplaintModel.findAll({
        tenant_id: !isNaN(tenant_id) ? tenant_id : null,
        owner_id: !isNaN(owner_id) ? owner_id : null,
        target: normalizedTarget,
        status: status || null,
        flow: normalizedFlow,
        search: searchText,
        page,
        limit,
      });
      return res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async getComplaintById(req, res, next) {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) return res.status(400).json({ error: 'ID pengaduan tidak valid' });
      const complaint = await ComplaintModel.findById(id);
      if (!complaint) return res.status(404).json({ error: 'Pengaduan tidak ditemukan' });
      if (!canAccess(req.user, complaint)) {
        return res
          .status(403)
          .json({ error: 'Akses ditolak. Anda tidak memiliki akses ke pengaduan ini' });
      }
      return res.json({ complaint });
    } catch (err) {
      next(err);
    }
  },

  async addResponse(req, res, next) {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) return res.status(400).json({ error: 'ID pengaduan tidak valid' });
      const complaint = await ComplaintModel.findById(id);
      if (!complaint) return res.status(404).json({ error: 'Pengaduan tidak ditemukan' });

      if (complaint.target === 'admin') {
        if (req.user.role !== 'admin') {
          return res.status(403).json({
            error: 'Akses ditolak. Hanya Admin JeJakos yang dapat menanggapi pengaduan ke Admin',
          });
        }
      } else {
        if (req.user.role === 'admin') {
          return res.status(403).json({
            error:
              'Akses ditolak. Admin hanya berfungsi memantau pengaduan ke pemilik kos dan tidak dapat menanggapi tiket ini',
          });
        }
        if (!complaint.booking || req.user.id !== complaint.booking.owner_id) {
          return res
            .status(403)
            .json({ error: 'Akses ditolak. Hanya pemilik kos terkait yang dapat menanggapi pengaduan' });
        }
      }

      await ComplaintModel.addResponse({
        complaint_id: id,
        user_id: req.user.id,
        content: req.body.content.trim(),
      });
      return res
        .status(201)
        .json({ message: 'Tanggapan berhasil dikirim', complaint: await ComplaintModel.findById(id) });
    } catch (err) {
      next(err);
    }
  },

  async updateStatus(req, res, next) {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) return res.status(400).json({ error: 'ID pengaduan tidak valid' });
      const complaint = await ComplaintModel.findById(id);
      if (!complaint) return res.status(404).json({ error: 'Pengaduan tidak ditemukan' });

      if (complaint.target === 'admin') {
        if (req.user.role !== 'admin') {
          return res.status(403).json({
            error: 'Akses ditolak. Hanya Admin JeJakos yang dapat memproses pengaduan ke Admin',
          });
        }
      } else {
        if (req.user.role === 'admin') {
          return res.status(403).json({
            error:
              'Akses ditolak. Admin hanya berfungsi memantau pengaduan ke pemilik kos dan tidak dapat mengubah status tiket ini',
          });
        }
        if (!complaint.booking || req.user.id !== complaint.booking.owner_id) {
          return res
            .status(403)
            .json({ error: 'Akses ditolak. Hanya pemilik kos terkait yang dapat mengubah status pengaduan' });
        }
      }

      await ComplaintModel.updateStatus(id, req.body.status);
      return res.json({
        message: 'Status pengaduan berhasil diperbarui',
        complaint: await ComplaintModel.findById(id),
      });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = ComplaintController;
