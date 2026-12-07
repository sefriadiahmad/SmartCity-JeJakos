const express = require('express');
const cors = require('cors');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const { loadEnv } = require('./config/env');
const errorHandler = require('./middleware/errorHandler');

// Load environment variables
loadEnv();

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);

const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');

// Socket.IO setup
const io = new Server(server, {
  cors: {
    origin: clientUrl,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});
app.set('io', io);

// Middleware
app.use(cors({
  origin: clientUrl,
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files (uploaded photos)
const uploadsDir = path.resolve(__dirname, '../uploads');
fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/kos', require('./routes/kos'));
app.use('/api/bookings', require('./routes/booking'));
app.use('/api/invoices', require('./routes/invoice'));
app.use('/api/payments', require('./routes/payment'));
app.use('/api/conversations', require('./routes/chat'));
app.use('/api/chatbot', require('./routes/chatbot'));
app.use('/api/reviews', require('./routes/review'));
app.use('/api/complaints', require('./routes/complaint'));
app.use('/api/admin', require('./routes/admin'));

// Socket.IO handlers (F-25, F-26)
require('./socket/socketHandler')(io);

// Error handler (harus terakhir)
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 5000;
if (require.main === module) {
  const { startCronJobs } = require('./services/cron.service');
  startCronJobs(io);

  server.listen(PORT, () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
  });
}

// Export for testing
module.exports = { app, server, io };
