-- JeJakos Migration 002: Separate complaint targets (owner vs admin)
-- Allows complaints directed specifically to Admin JeJakos without requiring an active booking,
-- while keeping tenant-to-owner complaints linked to bookings.

ALTER TABLE complaints
  MODIFY COLUMN booking_id INT NULL,
  ADD COLUMN target ENUM('owner','admin') NOT NULL DEFAULT 'owner' AFTER booking_id,
  ADD COLUMN category VARCHAR(100) NULL AFTER target,
  ADD INDEX idx_complaints_target_status (target, status);
