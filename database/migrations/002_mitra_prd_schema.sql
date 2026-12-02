-- JeJakos Mitra Portal Schema Migration (PRD §6 M1-M10, §9, §10, §11)
-- Safe to run once via: node database/migrate.js

USE jejakos;

-- ============================================================
-- 1. PARTNER PROFILES (M1.2, M1.3, M10.3, M10.4)
-- ============================================================
CREATE TABLE IF NOT EXISTS partner_profiles (
  id                    INT PRIMARY KEY AUTO_INCREMENT,
  user_id               INT UNIQUE NOT NULL,
  business_name         VARCHAR(255),
  business_phone        VARCHAR(30),
  business_address      TEXT,
  bank_name             VARCHAR(100),
  bank_account_number   VARCHAR(100),
  bank_account_name     VARCHAR(255),
  verification_status   ENUM('pending','approved','rejected') DEFAULT 'pending',
  rejection_reason      TEXT,
  notify_email          BOOLEAN DEFAULT TRUE,
  notify_inapp          BOOLEAN DEFAULT TRUE,
  reminder_days_before  INT DEFAULT 3,
  created_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_partner_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 2. VERIFICATION DOCUMENTS (M1.2, M1.3)
-- ============================================================
CREATE TABLE IF NOT EXISTS verification_documents (
  id          INT PRIMARY KEY AUTO_INCREMENT,
  partner_id  INT NOT NULL,
  doc_type    ENUM('ktp','kepemilikan','izin_usaha','lainnya') NOT NULL DEFAULT 'ktp',
  doc_label   VARCHAR(150),
  file_url    VARCHAR(500) NOT NULL,
  status      ENUM('pending','approved','rejected') DEFAULT 'pending',
  notes       TEXT,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_verif_partner FOREIGN KEY (partner_id) REFERENCES partner_profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 3. ENHANCE KOS (M2.1 rules, M2.6 listing_status)
-- ============================================================
ALTER TABLE kos
  ADD COLUMN rules TEXT NULL AFTER description,
  ADD COLUMN listing_status ENUM('draft','pending_verification','verified','rejected','inactive') DEFAULT 'pending_verification' AFTER status,
  ADD COLUMN rejection_reason TEXT NULL AFTER listing_status;

UPDATE kos
SET listing_status = CASE
  WHEN status = 'inactive' THEN 'inactive'
  WHEN is_approved = 1 THEN 'verified'
  ELSE 'pending_verification'
END;

-- ============================================================
-- 4. ENHANCE ROOMS (M2.2 harian/bulanan/tahunan, size, room_status)
-- ============================================================
ALTER TABLE rooms
  MODIFY COLUMN pay_period ENUM('harian','bulanan','tahunan') DEFAULT 'bulanan',
  ADD COLUMN size VARCHAR(50) NULL AFTER room_number,
  ADD COLUMN room_status ENUM('available','booked','occupied','inactive') DEFAULT 'available' AFTER is_available,
  ADD COLUMN facilities_text TEXT NULL AFTER description;

UPDATE rooms
SET room_status = CASE WHEN is_available = 1 THEN 'available' ELSE 'occupied' END;

-- ============================================================
-- 5. ENHANCE BOOKINGS (M3.1/M3.4 expires_at, M4.3 manual tenant, M4.4 end_reason)
-- ============================================================
ALTER TABLE bookings
  MODIFY COLUMN tenant_id INT NULL,
  ADD COLUMN source ENUM('platform','manual') DEFAULT 'platform' AFTER status,
  ADD COLUMN manual_tenant_name VARCHAR(255) NULL AFTER tenant_id,
  ADD COLUMN manual_tenant_phone VARCHAR(30) NULL AFTER manual_tenant_name,
  ADD COLUMN expires_at TIMESTAMP NULL AFTER check_out_date,
  ADD COLUMN end_reason TEXT NULL AFTER notes;

-- ============================================================
-- 6. ENHANCE INVOICES (M5.2 manual/additional, M5.3 proof, M5.5 partial/cancelled)
-- ============================================================
ALTER TABLE invoices
  ADD COLUMN invoice_type ENUM('rent','additional','adjustment') DEFAULT 'rent' AFTER booking_id,
  ADD COLUMN description VARCHAR(255) NULL AFTER invoice_type,
  ADD COLUMN paid_amount DECIMAL(12,2) DEFAULT 0 AFTER amount,
  MODIFY COLUMN status ENUM('unpaid','partial','paid','overdue','cancelled') DEFAULT 'unpaid',
  ADD COLUMN cancel_reason TEXT NULL AFTER paid_at,
  ADD COLUMN proof_url VARCHAR(500) NULL AFTER payment_ref;

UPDATE invoices
SET paid_amount = amount
WHERE status = 'paid' AND paid_amount = 0;

-- ============================================================
-- 7. ENHANCE COMPLAINTS (M6.1 kategori & foto)
-- ============================================================
ALTER TABLE complaints
  ADD COLUMN category VARCHAR(100) DEFAULT 'Fasilitas' AFTER subject,
  ADD COLUMN photo_url VARCHAR(500) NULL AFTER description;

-- ============================================================
-- 8. ENHANCE REVIEWS & MODERATION REPORTS (M7.1-M7.3, BR-02)
-- ============================================================
ALTER TABLE reviews
  ADD COLUMN rating_cleanliness TINYINT NULL AFTER rating,
  ADD COLUMN rating_security TINYINT NULL AFTER rating_cleanliness,
  ADD COLUMN rating_facilities TINYINT NULL AFTER rating_security,
  ADD COLUMN rating_responsiveness TINYINT NULL AFTER rating_facilities,
  ADD COLUMN owner_reply TEXT NULL AFTER content,
  ADD COLUMN owner_reply_at TIMESTAMP NULL AFTER owner_reply;

CREATE TABLE IF NOT EXISTS moderation_reports (
  id           INT PRIMARY KEY AUTO_INCREMENT,
  target_type  ENUM('review','kos') NOT NULL DEFAULT 'review',
  target_id    INT NOT NULL,
  reporter_id  INT NOT NULL,
  reason       VARCHAR(150) NOT NULL,
  description  TEXT,
  status       ENUM('pending','resolved','dismissed') DEFAULT 'pending',
  admin_notes  TEXT,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_modrep_reporter FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 9. PLANS, SUBSCRIPTIONS, SUBSCRIPTION INVOICES (M9 & §10)
-- ============================================================
CREATE TABLE IF NOT EXISTS plans (
  id              INT PRIMARY KEY AUTO_INCREMENT,
  slug            VARCHAR(50) UNIQUE NOT NULL,
  name            VARCHAR(100) NOT NULL,
  description     TEXT,
  price           DECIMAL(12,2) NOT NULL DEFAULT 0,
  period          ENUM('trial','monthly','yearly') NOT NULL DEFAULT 'monthly',
  trial_days      INT DEFAULT 0,
  max_properties  INT DEFAULT 1,
  max_rooms       INT DEFAULT 10,
  features        JSON,
  is_active       BOOLEAN DEFAULT TRUE,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS subscriptions (
  id           INT PRIMARY KEY AUTO_INCREMENT,
  partner_id   INT NOT NULL,
  plan_id      INT NOT NULL,
  status       ENUM('trial','active','due','grace','inactive') NOT NULL DEFAULT 'trial',
  started_at   DATE NOT NULL,
  due_date     DATE NOT NULL,
  grace_until  DATE NULL,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_sub_partner FOREIGN KEY (partner_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sub_plan FOREIGN KEY (plan_id) REFERENCES plans(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS subscription_invoices (
  id               INT PRIMARY KEY AUTO_INCREMENT,
  subscription_id  INT NOT NULL,
  partner_id       INT NOT NULL,
  plan_id          INT NOT NULL,
  amount           DECIMAL(12,2) NOT NULL,
  status           ENUM('unpaid','paid') DEFAULT 'unpaid',
  payment_method   VARCHAR(50),
  payment_ref      VARCHAR(255),
  paid_at          TIMESTAMP NULL,
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_subinv_sub FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE CASCADE,
  CONSTRAINT fk_subinv_partner FOREIGN KEY (partner_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_subinv_plan FOREIGN KEY (plan_id) REFERENCES plans(id)
) ENGINE=InnoDB;

-- ============================================================
-- 10. IN-APP NOTIFICATIONS (M10.1)
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
  id          INT PRIMARY KEY AUTO_INCREMENT,
  user_id     INT NOT NULL,
  type        VARCHAR(50) NOT NULL DEFAULT 'info',
  title       VARCHAR(255) NOT NULL,
  message     TEXT NOT NULL,
  link        VARCHAR(255),
  is_read     BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 11. SEED DEFAULT PLANS (PRD §10)
-- ============================================================
INSERT INTO plans (slug, name, description, price, period, trial_days, max_properties, max_rooms, features, is_active) VALUES
('trial', 'Uji Coba Gratis', 'Akses penuh fitur awal selama 14 hari untuk mencoba digitalisasi kos di JeJakos.', 0.00, 'trial', 14, 2, 20, JSON_ARRAY('Listing kos & kamar, peta, percakapan', 'Pemesanan & pembayaran', 'Ulasan & tanggapan', 'Pencatatan penghuni', 'Tagihan otomatis & pengingat', 'Tiket pengaduan'), TRUE),
('dasar', 'Dasar', 'Cocok untuk Mitra Rumahan dengan sedikit kamar agar lebih mudah ditemukan pencari kos.', 49000.00, 'monthly', 0, 1, 10, JSON_ARRAY('Listing kos & kamar, peta, percakapan', 'Pemesanan & pembayaran', 'Ulasan & tanggapan', 'Posisi netral dalam rekomendasi'), TRUE),
('profesional', 'Profesional', 'Ideal untuk Mitra Pengelola dengan puluhan kamar dan kebutuhan penagihan otomatis.', 99000.00, 'monthly', 0, 3, 40, JSON_ARRAY('Semua fitur paket Dasar', 'Pencatatan penghuni', 'Tagihan otomatis & pengingat', 'Tiket pengaduan penyewa', 'Laporan ringkas okupansi & pendapatan'), TRUE),
('usaha', 'Skala Usaha', 'Untuk pengelola beberapa bangunan kos dengan staf dan kebutuhan ekspor laporan.', 199000.00, 'monthly', 0, 20, 250, JSON_ARRAY('Semua fitur paket Profesional', 'Multi-properti hingga 20 kos', 'Peran staf (persiapan R2)', 'Ekspor laporan CSV lengkap'), TRUE)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  description = VALUES(description),
  price = VALUES(price),
  max_properties = VALUES(max_properties),
  max_rooms = VALUES(max_rooms),
  features = VALUES(features);
