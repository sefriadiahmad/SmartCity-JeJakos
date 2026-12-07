const express = require('express');
const { body } = require('express-validator');
const complaintController = require('../controllers/complaint.controller');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(auth);

router.post(
  '/',
  [
    body('target').optional().isIn(['owner', 'admin']).withMessage('Tujuan pengaduan tidak valid'),
    body('booking_id')
      .optional({ nullable: true, checkFalsy: true })
      .isInt()
      .withMessage('ID pemesanan harus berupa angka'),
    body('category')
      .optional({ nullable: true, checkFalsy: true })
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Kategori pengaduan harus berisi 2-100 karakter'),
    body('subject')
      .trim()
      .isLength({ min: 3, max: 255 })
      .withMessage('Subjek harus berisi 3-255 karakter'),
    body('description')
      .trim()
      .isLength({ min: 10, max: 5000 })
      .withMessage('Deskripsi harus berisi 10-5000 karakter'),
    validate,
  ],
  complaintController.createComplaint
);

router.get('/', complaintController.listComplaints);
router.get('/:id', complaintController.getComplaintById);

router.post(
  '/:id/responses',
  [
    body('content')
      .trim()
      .isLength({ min: 1, max: 5000 })
      .withMessage('Tanggapan harus berisi 1-5000 karakter'),
    validate,
  ],
  complaintController.addResponse
);

router.put(
  '/:id/status',
  [
    body('status').isIn(['open', 'in_progress', 'resolved']).withMessage('Status pengaduan tidak valid'),
    validate,
  ],
  complaintController.updateStatus
);

module.exports = router;
