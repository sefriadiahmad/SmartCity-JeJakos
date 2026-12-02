-- JeJakos Mitra Portal Seed Data (idempotent)
USE jejakos;

-- 1. Partner profiles for seeded pemilik users (id 2, 3, 4)
INSERT INTO partner_profiles (user_id, business_name, business_phone, business_address, bank_name, bank_account_number, bank_account_name, verification_status) VALUES
(2, 'Berkah Hunian Mendalo', '081377889900', 'Jl. Lintas Sumatera, Mendalo Darat, Jambi Luar Kota', 'Bank Jambi', '3001234567', 'Budi Santoso', 'approved'),
(3, 'Griya Annisa UIN Jambi', '082166554433', 'Jl. Lintas Jambi - Muara Bulian KM 16, Sungai Duren', 'BSI', '7123456789', 'Siti Rahma', 'approved'),
(4, 'Batanghari Residence Group', '085211223344', 'Jl. Slamet Riyadi No. 45, Kel. Sungai Putri, Jambi', 'BCA', '5210987654', 'Hendra Wijaya', 'approved')
ON DUPLICATE KEY UPDATE
  business_name = VALUES(business_name),
  verification_status = VALUES(verification_status);

-- 2. Default subscriptions for seeded pemilik users if none exist
INSERT INTO subscriptions (partner_id, plan_id, status, started_at, due_date, grace_until)
SELECT 2, p.id, 'active', CURDATE(), DATE_ADD(CURDATE(), INTERVAL 25 DAY), DATE_ADD(CURDATE(), INTERVAL 32 DAY)
FROM plans p WHERE p.slug = 'profesional'
  AND NOT EXISTS (SELECT 1 FROM subscriptions s WHERE s.partner_id = 2);

INSERT INTO subscriptions (partner_id, plan_id, status, started_at, due_date, grace_until)
SELECT 3, p.id, 'trial', CURDATE(), DATE_ADD(CURDATE(), INTERVAL 14 DAY), DATE_ADD(CURDATE(), INTERVAL 21 DAY)
FROM plans p WHERE p.slug = 'trial'
  AND NOT EXISTS (SELECT 1 FROM subscriptions s WHERE s.partner_id = 3);

INSERT INTO subscriptions (partner_id, plan_id, status, started_at, due_date, grace_until)
SELECT 4, p.id, 'active', CURDATE(), DATE_ADD(CURDATE(), INTERVAL 20 DAY), DATE_ADD(CURDATE(), INTERVAL 27 DAY)
FROM plans p WHERE p.slug = 'usaha'
  AND NOT EXISTS (SELECT 1 FROM subscriptions s WHERE s.partner_id = 4);

-- 3. Welcome notification for seeded pemilik
INSERT INTO notifications (user_id, type, title, message, link, is_read)
SELECT 2, 'subscription', 'Paket Profesional Aktif', 'Langganan Paket Profesional Anda aktif dan seluruh fitur pengelolaan penghuni, tagihan otomatis, dan pengaduan siap digunakan.', '/mitra/langganan', FALSE
WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE user_id = 2);
