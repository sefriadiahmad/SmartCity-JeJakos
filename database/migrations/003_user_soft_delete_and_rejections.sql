-- JeJakos Migration 003: Soft-delete users (preserve booking/payment history)
-- and explicit rejection status for kos listings & owner partner applications.

ALTER TABLE users
  ADD COLUMN deleted_at TIMESTAMP NULL DEFAULT NULL AFTER is_approved,
  ADD COLUMN partner_rejected_at TIMESTAMP NULL DEFAULT NULL AFTER deleted_at,
  ADD INDEX idx_users_deleted_at (deleted_at);

ALTER TABLE kos
  ADD COLUMN approval_status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending' AFTER is_approved,
  ADD INDEX idx_kos_approval_status (approval_status);

UPDATE kos
SET approval_status = CASE WHEN is_approved = 1 THEN 'approved' ELSE 'pending' END;
