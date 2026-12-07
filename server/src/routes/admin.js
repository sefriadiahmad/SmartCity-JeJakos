const express = require('express');
const { body, param } = require('express-validator');
const adminController = require('../controllers/admin.controller');
const auth = require('../middleware/auth');
const rbac = require('../middleware/rbac');
const validate = require('../middleware/validate');

const router = express.Router();

// Semua route admin mewajibkan login dan role 'admin'
router.use(auth);
router.use(rbac('admin'));

// F-17, F-15: Manajemen User & Dashboard
router.get('/dashboard', adminController.getDashboard);
router.get('/users', adminController.listUsers);
router.get('/users/:id', adminController.getUserById);
router.put('/users/:id/approve', adminController.approveUser);
router.put(
  '/users/:id/reject',
  [param('id').isInt().withMessage('ID pengguna harus berupa angka'), validate],
  adminController.rejectUser
);
router.delete(
  '/users/:id',
  [param('id').isInt().withMessage('ID pengguna harus berupa angka'), validate],
  adminController.deleteUser
);

// F-17, F-16: Verifikasi & Listing Kos
router.get('/kos', adminController.listKos);
router.get('/kos/:id', adminController.getKosById);
router.put('/kos/:id/approve', adminController.approveKos);
router.put(
  '/kos/:id/reject',
  [param('id').isInt().withMessage('ID kos harus berupa angka'), validate],
  adminController.rejectKos
);

// F-17: Daftar Kamar
router.get('/rooms', adminController.listRooms);

// F-18: Moderasi Ulasan
router.get('/reviews', adminController.listReviews);
router.put(
  '/reviews/:id/moderate',
  [
    param('id').isInt().withMessage('ID ulasan harus berupa angka'),
    body('is_moderated').isBoolean().withMessage('Status moderasi harus bernilai true atau false'),
    validate,
  ],
  adminController.moderateReview
);
router.delete('/reviews/:id', [param('id').isInt().withMessage('ID ulasan harus berupa angka'), validate], adminController.deleteReview);

// F-23: Pemantauan Log Chatbot (Data Pribadi Disamarkan)
router.get('/chatbot-logs', adminController.listChatbotLogs);

// Pemantauan & Tindak Lanjut Pengaduan
// Admin hanya memantau pengaduan ke pemilik, dan dapat membalas/memproses pengaduan ke Admin
router.get('/complaints', adminController.listComplaints);
router.get(
  '/complaints/:id',
  [param('id').isInt().withMessage('ID pengaduan harus berupa angka'), validate],
  adminController.getComplaintById
);
router.post(
  '/complaints/:id/responses',
  [
    param('id').isInt().withMessage('ID pengaduan harus berupa angka'),
    body('content')
      .trim()
      .isLength({ min: 1, max: 5000 })
      .withMessage('Tanggapan harus berisi 1-5000 karakter'),
    validate,
  ],
  adminController.addComplaintResponse
);
router.put(
  '/complaints/:id/status',
  [
    param('id').isInt().withMessage('ID pengaduan harus berupa angka'),
    body('status')
      .isIn(['open', 'in_progress', 'resolved'])
      .withMessage('Status pengaduan tidak valid'),
    validate,
  ],
  adminController.updateComplaintStatus
);

module.exports = router;
