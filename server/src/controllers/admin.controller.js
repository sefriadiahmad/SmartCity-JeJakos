const db = require('../config/db');
const UserModel = require('../models/user.model');
const KosModel = require('../models/kos.model');
const RoomModel = require('../models/room.model');
const ReviewModel = require('../models/review.model');
const ChatbotModel = require('../models/chatbot.model');
const ComplaintModel = require('../models/complaint.model');

const AdminController = {
  // GET /api/admin/dashboard — statistik platform (design.md §3 line 332)
  async getDashboard(req, res, next) {
    try {
      const [[{ totalUsers }]] = await db.execute('SELECT COUNT(*) AS totalUsers FROM users WHERE deleted_at IS NULL');
      const [[{ pendingOwners }]] = await db.execute("SELECT COUNT(*) AS pendingOwners FROM users WHERE role = 'pemilik' AND is_approved = 0 AND deleted_at IS NULL");
      const [[{ totalKos }]] = await db.execute('SELECT COUNT(*) AS totalKos FROM kos');
      const [[{ pendingKos }]] = await db.execute("SELECT COUNT(*) AS pendingKos FROM kos k JOIN users u ON k.owner_id = u.id WHERE k.approval_status = 'pending' AND u.deleted_at IS NULL");
      const [[{ totalReviews }]] = await db.execute('SELECT COUNT(*) AS totalReviews FROM reviews');
      const [[{ totalRooms }]] = await db.execute('SELECT COUNT(*) AS totalRooms FROM rooms');

      // Analytics breakdowns (unapproved pemilik still operates as pencari until approved)
      const [usersByRole] = await db.execute(
        `SELECT CASE WHEN role = 'pemilik' AND is_approved = 0 THEN 'pencari' ELSE role END AS role,
                COUNT(*) AS count
         FROM users
         WHERE deleted_at IS NULL
         GROUP BY CASE WHEN role = 'pemilik' AND is_approved = 0 THEN 'pencari' ELSE role END`
      );
      const [kosByType] = await db.execute('SELECT type, COUNT(*) AS count FROM kos GROUP BY type');
      const [kosByDistrict] = await db.execute('SELECT COALESCE(district, \'Lainnya\') AS district, COUNT(*) AS count FROM kos GROUP BY district ORDER BY count DESC LIMIT 10');
      const [[{ availableRooms }]] = await db.execute('SELECT COUNT(*) AS availableRooms FROM rooms WHERE is_available = 1');
      const [ratingDist] = await db.execute('SELECT rating, COUNT(*) AS count FROM reviews GROUP BY rating ORDER BY rating');

      // Monthly registration trend (last 6 months)
      const [monthlyUsers] = await db.execute(
        `SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS count
         FROM users
         WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
         GROUP BY month ORDER BY month`
      );
      const [monthlyKos] = await db.execute(
        `SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS count
         FROM kos
         WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
         GROUP BY month ORDER BY month`
      );

      // Latest 5 records for preview tables
      const [latestUsers] = await db.execute(
        'SELECT id, name, email, role, is_approved, created_at FROM users WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 5'
      );
      const [latestKos] = await db.execute(
        'SELECT id, name, type, district, is_approved, status, created_at FROM kos ORDER BY created_at DESC LIMIT 5'
      );
      const [latestReviews] = await db.execute(
        `SELECT r.id, r.rating, r.content, r.created_at, u.name AS user_name, k.name AS kos_name
         FROM reviews r
         LEFT JOIN users u ON r.user_id = u.id
         LEFT JOIN kos k ON r.kos_id = k.id
         ORDER BY r.created_at DESC LIMIT 5`
      );
      const complaintSummary = await ComplaintModel.getSummary();

      res.json({
        totalUsers: Number(totalUsers),
        pendingOwners: Number(pendingOwners),
        totalKos: Number(totalKos),
        pendingKos: Number(pendingKos),
        totalReviews: Number(totalReviews),
        totalRooms: Number(totalRooms),
        availableRooms: Number(availableRooms),
        occupiedRooms: Number(totalRooms) - Number(availableRooms),
        usersByRole,
        kosByType,
        kosByDistrict,
        ratingDist,
        monthlyUsers,
        monthlyKos,
        latestUsers,
        latestKos,
        latestReviews,
        complaintSummary,
      });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/admin/users — list pengguna (filter, segment, summary & pagination)
  async listUsers(req, res, next) {
    try {
      const {
        page = 1,
        limit = 10,
        role,
        search,
        q,
        is_approved,
        is_verified,
        segment,
        account_status = 'active',
      } = req.query;

      let parsedApproved = null;
      if (is_approved !== undefined && is_approved !== '') {
        parsedApproved = is_approved === 'true' || is_approved === '1' || is_approved === true;
      }

      let parsedVerified = null;
      if (is_verified !== undefined && is_verified !== '') {
        parsedVerified = is_verified === 'true' || is_verified === '1' || is_verified === true;
      }

      const [result, summary] = await Promise.all([
        UserModel.findAll({
          page,
          limit,
          role: role || null,
          search: search || q || null,
          is_approved: parsedApproved,
          is_verified: parsedVerified,
          segment: segment || null,
          account_status: account_status || 'active',
        }),
        UserModel.getSummary(),
      ]);

      res.json({ ...result, summary });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/admin/users/:id — detail pengguna
  async getUserById(req, res, next) {
    try {
      const { id } = req.params;
      const user = await UserModel.findById(id);
      if (!user) {
        return res.status(404).json({ error: 'Pengguna tidak ditemukan' });
      }

      res.json({
        ...user,
        is_verified: Boolean(user.is_verified),
        is_approved: Boolean(user.is_approved),
      });
    } catch (err) {
      next(err);
    }
  },

  // PUT /api/admin/users/:id/approve — verifikasi pemilik kos (approve/reject)
  async approveUser(req, res, next) {
    try {
      const { id } = req.params;
      const { is_approved, approve } = req.body || {};

      const user = await UserModel.findById(id);
      if (!user) {
        return res.status(404).json({ error: 'Pengguna tidak ditemukan' });
      }

      if (user.deleted_at) {
        return res.status(400).json({ error: 'Pengguna sudah dinonaktifkan dan tidak dapat diubah persetujuannya' });
      }

      if (user.role !== 'pemilik') {
        return res.status(400).json({ error: 'Hanya akun pemilik yang memerlukan persetujuan' });
      }

      let targetApproved = true;
      if (is_approved !== undefined) {
        targetApproved = is_approved === true || is_approved === 'true' || is_approved === 1 || is_approved === '1';
      } else if (approve !== undefined) {
        targetApproved = approve === true || approve === 'true' || approve === 1 || approve === '1';
      }

      await UserModel.setApproved(id, targetApproved);
      const updatedUser = await UserModel.findById(id);

      res.json({
        message: targetApproved
          ? 'Pemilik berhasil disetujui'
          : 'Persetujuan pemilik berhasil dibatalkan',
        user: {
          ...updatedUser,
          is_verified: Boolean(updatedUser.is_verified),
          is_approved: Boolean(updatedUser.is_approved),
          is_deleted: Boolean(updatedUser.deleted_at),
        },
      });
    } catch (err) {
      next(err);
    }
  },

  // PUT /api/admin/users/:id/reject — tolak pengajuan pemilik kos (kembali menjadi pencari)
  async rejectUser(req, res, next) {
    try {
      const id = parseInt(req.params.id, 10);
      const user = await UserModel.findById(id);
      if (!user) {
        return res.status(404).json({ error: 'Pengguna tidak ditemukan' });
      }
      if (user.deleted_at) {
        return res.status(400).json({ error: 'Pengguna sudah dinonaktifkan' });
      }
      if (user.role !== 'pemilik' || Boolean(user.is_approved)) {
        return res.status(400).json({
          error: 'Hanya pengajuan calon pemilik yang berstatus menunggu yang dapat ditolak',
        });
      }

      await UserModel.rejectPartner(id);
      const updatedUser = await UserModel.findById(id);

      res.json({
        message: 'Pengajuan pemilik berhasil ditolak. Akun tetap berstatus pencari kos.',
        user: {
          ...updatedUser,
          is_verified: Boolean(updatedUser.is_verified),
          is_approved: Boolean(updatedUser.is_approved),
          is_deleted: Boolean(updatedUser.deleted_at),
        },
      });
    } catch (err) {
      next(err);
    }
  },

  // DELETE /api/admin/users/:id — hapus/nonaktifkan pengguna (soft-delete, riwayat tetap tersimpan)
  async deleteUser(req, res, next) {
    try {
      const id = parseInt(req.params.id, 10);
      if (id === req.user.id) {
        return res.status(400).json({ error: 'Anda tidak dapat menghapus akun admin Anda sendiri' });
      }

      const user = await UserModel.findById(id);
      if (!user) {
        return res.status(404).json({ error: 'Pengguna tidak ditemukan' });
      }
      if (user.role === 'admin') {
        return res.status(403).json({ error: 'Akun admin tidak dapat dihapus' });
      }
      if (user.deleted_at) {
        return res.status(400).json({ error: 'Akun pengguna sudah dinonaktifkan sebelumnya' });
      }

      const { deactivatedKosCount } = await UserModel.softDelete(id);
      const updatedUser = await UserModel.findById(id);

      const message =
        deactivatedKosCount > 0
          ? `Akun pengguna berhasil dinonaktifkan dan ${deactivatedKosCount} listing kos telah dinonaktifkan. Riwayat pemesanan dan pembayaran tetap tersimpan.`
          : 'Akun pengguna berhasil dinonaktifkan. Riwayat pemesanan dan pembayaran tetap tersimpan.';

      res.json({
        message,
        deactivatedKosCount,
        user: {
          ...updatedUser,
          is_verified: Boolean(updatedUser.is_verified),
          is_approved: Boolean(updatedUser.is_approved),
          is_deleted: Boolean(updatedUser.deleted_at),
        },
      });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/admin/kos — list semua kos (semua status & approval)
  async listKos(req, res, next) {
    try {
      const {
        page = 1,
        limit = 10,
        search,
        q,
        district,
        type,
        status,
        is_approved,
        approval_status,
        owner_id,
        sort,
      } = req.query;

      let parsedApproved = null;
      if (is_approved !== undefined && is_approved !== '') {
        parsedApproved = is_approved === 'true' || is_approved === '1' || is_approved === true;
      }

      const [result, summary] = await Promise.all([
        KosModel.findAll({
          page,
          limit,
          search: search || q || null,
          district: district || null,
          type: type || null,
          status: status || null,
          is_approved: parsedApproved,
          approval_status: approval_status || null,
          include_deleted_owners: true,
          owner_id: owner_id ? parseInt(owner_id, 10) : null,
          sort: sort || null,
        }),
        KosModel.getAdminSummary(),
      ]);

      res.json({ ...result, summary });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/admin/kos/:id — detail kos untuk admin
  async getKosById(req, res, next) {
    try {
      const { id } = req.params;
      const kos = await KosModel.findById(id);
      if (!kos) {
        return res.status(404).json({ error: 'Kos tidak ditemukan' });
      }

      res.json(kos);
    } catch (err) {
      next(err);
    }
  },

  // PUT /api/admin/kos/:id/approve — verifikasi listing kos (approve/reject)
  async approveKos(req, res, next) {
    try {
      const { id } = req.params;
      const { is_approved, approve } = req.body || {};

      const kos = await KosModel.findById(id);
      if (!kos) {
        return res.status(404).json({ error: 'Kos tidak ditemukan' });
      }

      let targetApproved = true;
      if (is_approved !== undefined) {
        targetApproved = is_approved === true || is_approved === 'true' || is_approved === 1 || is_approved === '1';
      } else if (approve !== undefined) {
        targetApproved = approve === true || approve === 'true' || approve === 1 || approve === '1';
      }

      if (targetApproved && kos.owner_is_deleted) {
        return res.status(400).json({
          error: 'Tidak dapat menyetujui listing karena akun pemilik kos telah dinonaktifkan',
        });
      }

      await KosModel.update(id, {
        is_approved: targetApproved,
        approval_status: targetApproved ? 'approved' : 'pending',
        ...(targetApproved ? { status: 'active' } : {}),
      });
      const updatedKos = await KosModel.findById(id);

      res.json({
        message: targetApproved
          ? 'Kos berhasil disetujui'
          : 'Persetujuan kos berhasil dibatalkan',
        kos: updatedKos,
      });
    } catch (err) {
      next(err);
    }
  },

  // PUT /api/admin/kos/:id/reject — tolak listing kos
  async rejectKos(req, res, next) {
    try {
      const id = parseInt(req.params.id, 10);
      const kos = await KosModel.findById(id);
      if (!kos) {
        return res.status(404).json({ error: 'Kos tidak ditemukan' });
      }

      await KosModel.update(id, {
        is_approved: false,
        approval_status: 'rejected',
        status: 'inactive',
      });
      const updatedKos = await KosModel.findById(id);

      res.json({
        message: 'Listing kos berhasil ditolak dan dinonaktifkan',
        kos: updatedKos,
      });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/admin/rooms — list kamar + summary
  async listRooms(req, res, next) {
    try {
      const {
        page = 1,
        limit = 10,
        kos_id,
        is_available,
        pay_period,
        kos_type,
        search,
        q,
        sort,
      } = req.query;

      let parsedAvailable = null;
      if (is_available !== undefined && is_available !== '') {
        parsedAvailable = is_available === 'true' || is_available === '1' || is_available === true;
      }

      const [result, summary] = await Promise.all([
        RoomModel.findAll({
          page,
          limit,
          kos_id: kos_id ? parseInt(kos_id, 10) : null,
          is_available: parsedAvailable,
          pay_period: pay_period || null,
          kos_type: kos_type || null,
          search: search || q || null,
          sort: sort || null,
        }),
        RoomModel.getSummary(),
      ]);

      res.json({ ...result, summary });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/admin/reviews — list ulasan untuk moderasi
  async listReviews(req, res, next) {
    try {
      const {
        page = 1,
        limit = 10,
        kos_id,
        user_id,
        is_moderated,
        search,
        q,
      } = req.query;

      let parsedModerated = null;
      if (is_moderated !== undefined && is_moderated !== '') {
        parsedModerated = is_moderated === 'true' || is_moderated === '1' || is_moderated === true;
      }

      const result = await ReviewModel.findAll({
        page,
        limit,
        kos_id: kos_id ? parseInt(kos_id, 10) : null,
        user_id: user_id ? parseInt(user_id, 10) : null,
        is_moderated: parsedModerated,
        search: search || q || null,
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  // PUT /api/admin/reviews/:id/moderate — moderasi ulasan (tandai/sembunyikan)
  async moderateReview(req, res, next) {
    try {
      const id = parseInt(req.params.id, 10);
      const { is_moderated } = req.body;

      const review = await ReviewModel.findById(id);
      if (!review) {
        return res.status(404).json({ error: 'Ulasan tidak ditemukan' });
      }

      const targetModerated = is_moderated === true || is_moderated === 'true';

      await ReviewModel.setModerated(id, targetModerated);
      const updatedReview = await ReviewModel.findById(id);

      res.json({
        message: targetModerated
          ? 'Ulasan berhasil dimoderasi'
          : 'Status moderasi ulasan berhasil dibatalkan',
        review: updatedReview,
      });
    } catch (err) {
      next(err);
    }
  },

  // DELETE /api/admin/reviews/:id — hapus ulasan melanggar
  async deleteReview(req, res, next) {
    try {
      const id = parseInt(req.params.id, 10);
      const review = await ReviewModel.findById(id);
      if (!review) {
        return res.status(404).json({ error: 'Ulasan tidak ditemukan' });
      }

      await ReviewModel.delete(id);
      res.json({ message: 'Ulasan berhasil dihapus' });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/admin/chatbot-logs — pantau log chatbot (data pribadi disamarkan, F-23)
  async listChatbotLogs(req, res, next) {
    try {
      const { page, limit, user_id, search, q, start_date, end_date } = req.query;

      const result = await ChatbotModel.findAllLogs({
        page,
        limit,
        user_id: user_id ? parseInt(user_id, 10) : null,
        search: search || q || null,
        start_date: start_date || null,
        end_date: end_date || null,
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  // GET /api/admin/complaints — pemantauan pengaduan (read-only)
  async listComplaints(req, res, next) {
    try {
      const { page = 1, limit = 10, target, status, flow, search, q } = req.query;
      const normalizedTarget = target === 'owner' || target === 'admin' ? target : null;
      const normalizedStatus =
        status === 'open' || status === 'in_progress' || status === 'resolved' ? status : null;
      const normalizedFlow = flow === 'incoming' || flow === 'outgoing' ? flow : null;

      const [result, summary] = await Promise.all([
        ComplaintModel.findAll({
          target: normalizedTarget,
          status: normalizedStatus,
          flow: normalizedFlow,
          search: search || q || null,
          page,
          limit,
        }),
        ComplaintModel.getSummary(),
      ]);

      res.json({ ...result, summary });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/admin/complaints/:id — detail pengaduan
  async getComplaintById(req, res, next) {
    try {
      const id = parseInt(req.params.id, 10);
      const complaint = await ComplaintModel.findById(id);
      if (!complaint) {
        return res.status(404).json({ error: 'Pengaduan tidak ditemukan' });
      }
      res.json({ complaint });
    } catch (err) {
      next(err);
    }
  },

  // POST /api/admin/complaints/:id/responses — balas pengaduan khusus ke Admin
  async addComplaintResponse(req, res, next) {
    try {
      const id = parseInt(req.params.id, 10);
      const complaint = await ComplaintModel.findById(id);
      if (!complaint) {
        return res.status(404).json({ error: 'Pengaduan tidak ditemukan' });
      }
      if (complaint.target !== 'admin') {
        return res.status(403).json({
          error:
            'Akses ditolak. Admin hanya berfungsi memantau pengaduan ke pemilik kos dan tidak dapat menanggapi tiket ini',
        });
      }

      await ComplaintModel.addResponse({
        complaint_id: id,
        user_id: req.user.id,
        content: req.body.content.trim(),
      });
      res.status(201).json({
        message: 'Tanggapan Admin berhasil dikirim',
        complaint: await ComplaintModel.findById(id),
      });
    } catch (err) {
      next(err);
    }
  },

  // PUT /api/admin/complaints/:id/status — proses/perbarui status pengaduan khusus ke Admin
  async updateComplaintStatus(req, res, next) {
    try {
      const id = parseInt(req.params.id, 10);
      const complaint = await ComplaintModel.findById(id);
      if (!complaint) {
        return res.status(404).json({ error: 'Pengaduan tidak ditemukan' });
      }
      if (complaint.target !== 'admin') {
        return res.status(403).json({
          error:
            'Akses ditolak. Admin hanya berfungsi memantau pengaduan ke pemilik kos dan tidak dapat mengubah status tiket ini',
        });
      }

      await ComplaintModel.updateStatus(id, req.body.status);
      res.json({
        message: 'Status pengaduan berhasil diperbarui',
        complaint: await ComplaintModel.findById(id),
      });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = AdminController;
