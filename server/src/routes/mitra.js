const express = require('express');
const { body, param } = require('express-validator');
const mitraController = require('../controllers/mitra.controller');
const auth = require('../middleware/auth');
const rbac = require('../middleware/rbac');
const validate = require('../middleware/validate');
const upload = require('../config/multer');

const router = express.Router();

router.use(auth, rbac('pemilik', 'admin'));

// Overview & onboarding
router.get('/overview', mitraController.getOverview);

// Partner profile & verification documents (M1.2, M1.3, M10.4)
router.get('/profile', mitraController.getProfile);
router.put('/profile', mitraController.updateProfile);
router.post('/documents', upload.doc.single('file'), mitraController.uploadDocument);
router.delete('/documents/:docId', mitraController.deleteDocument);
router.post('/resubmit-verification', mitraController.resubmitVerification);

// Tenants & lease lifecycle (M4)
router.get('/tenants', mitraController.listTenants);
router.post(
  '/tenants/manual',
  [
    body('room_id').isInt({ min: 1 }).withMessage('Pilih kamar yang valid'),
    body('tenant_name').trim().isLength({ min: 2, max: 255 }).withMessage('Nama penghuni minimal 2 karakter'),
    body('check_in_date').isISO8601().withMessage('Tanggal mulai sewa tidak valid'),
    body('check_out_date').optional({ nullable: true, checkFalsy: true }).isISO8601().withMessage('Tanggal selesai tidak valid'),
    validate,
  ],
  mitraController.createManualTenancy
);
router.put(
  '/tenants/:bookingId/extend',
  [
    param('bookingId').isInt({ min: 1 }),
    body('new_check_out_date').isISO8601().withMessage('Tanggal selesai baru wajib diisi'),
    validate,
  ],
  mitraController.extendTenancy
);
router.put(
  '/tenants/:bookingId/terminate',
  [
    param('bookingId').isInt({ min: 1 }),
    body('reason').trim().isLength({ min: 3, max: 500 }).withMessage('Alasan pengakhiran sewa minimal 3 karakter'),
    validate,
  ],
  mitraController.terminateTenancy
);

// Reviews & reputation (M7)
router.get('/reviews', mitraController.listReviews);
router.post(
  '/reviews/:id/reply',
  [
    param('id').isInt({ min: 1 }),
    body('reply').trim().isLength({ min: 2, max: 2000 }).withMessage('Tanggapan ulasan minimal 2 karakter'),
    validate,
  ],
  mitraController.replyReview
);
router.post(
  '/reviews/:id/report',
  [
    param('id').isInt({ min: 1 }),
    body('reason').trim().notEmpty().withMessage('Alasan pelaporan wajib dipilih'),
    validate,
  ],
  mitraController.reportReview
);

// Subscriptions (M9)
router.get('/subscription', mitraController.getSubscription);
router.post(
  '/subscription/checkout',
  [
    body('plan_slug').trim().notEmpty().withMessage('Paket wajib dipilih'),
    validate,
  ],
  mitraController.checkoutSubscription
);

// Notifications (M10.1)
router.get('/notifications', mitraController.getNotifications);
router.put('/notifications/read', mitraController.markNotificationsRead);

// Export data (M8.3, M9.6, BR-04)
router.get('/export/report', mitraController.exportData);

module.exports = router;
