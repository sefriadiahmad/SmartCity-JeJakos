const express = require('express');
const { body } = require('express-validator');
const chatbotController = require('../controllers/chatbot.controller');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

// GET /api/chatbot/context — konteks awal (mode tamu atau personalisasi user login)
router.get('/context', auth.optional, chatbotController.getContext);

// POST /api/chatbot/message — kirim pesan ke chatbot (bisa tanpa login; terpersonalisasi jika login)
router.post(
  '/message',
  auth.optional,
  [
    body('message')
      .trim()
      .notEmpty()
      .withMessage('Pesan wajib diisi')
      .isLength({ max: 2000 })
      .withMessage('Pesan maksimal 2000 karakter'),
    body('session_id').optional({ values: 'null' }).isString().trim().isLength({ max: 100 }),
    body('history').optional().isArray().withMessage('Riwayat harus berupa array'),
    validate,
  ],
  chatbotController.sendMessage
);

// GET /api/chatbot/history — riwayat pesan tersimpan (khusus pengguna yang sudah login)
router.get('/history', auth, chatbotController.getHistory);

module.exports = router;
