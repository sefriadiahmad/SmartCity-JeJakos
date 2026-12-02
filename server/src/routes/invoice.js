const express = require('express');
const invoiceController = require('../controllers/invoice.controller');
const auth = require('../middleware/auth');
const rbac = require('../middleware/rbac');
const upload = require('../config/multer');

const router = express.Router();

// Semua rute tagihan membutuhkan autentikasi
router.use(auth);

// GET /api/invoices — list tagihan (filter by role & status)
router.get('/', invoiceController.listInvoices);

// POST /api/invoices/manual-create — [pemilik, admin] terbitkan tagihan tambahan/manual (M5.2)
router.post('/manual-create', rbac('pemilik', 'admin'), invoiceController.createManualInvoice);

// POST /api/invoices/generate — [admin] manual trigger pemrosesan tagihan berulang (F-31)
router.post('/generate', rbac('admin'), invoiceController.triggerGenerate);

// POST /api/invoices/reminders/process — [admin] manual trigger scheduler pengingat (F-35)
router.post('/reminders/process', rbac('admin'), invoiceController.triggerReminders);

// GET /api/invoices/:id — detail tagihan
router.get('/:id', invoiceController.getInvoiceById);

// POST /api/invoices/:id/pay — [pencari, admin] siapkan pembayaran via Midtrans QRIS (F-32)
router.post('/:id/pay', invoiceController.payInvoice);

// POST /api/invoices/:id/simulate-pay — [pencari, admin] simulasi bayar lunas langsung (mode mock/sandbox)
router.post('/:id/simulate-pay', invoiceController.simulatePayment);

// POST /api/invoices/:id/manual — [pemilik, admin] catat bayar manual (F-33, M5.3/M5.5)
router.post('/:id/manual', rbac('pemilik', 'admin'), upload.doc.single('proof'), invoiceController.recordManualPayment);

// PUT /api/invoices/:id/cancel — [pemilik, admin] batalkan tagihan (§9.3)
router.put('/:id/cancel', rbac('pemilik', 'admin'), invoiceController.cancelInvoice);

// POST /api/invoices/:id/remind — [pemilik, admin] kirim pengingat tagihan ke penyewa (F-35)
router.post('/:id/remind', rbac('pemilik', 'admin'), invoiceController.sendSingleReminder);

module.exports = router;
