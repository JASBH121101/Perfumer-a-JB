-- Remembered Admin sessions are revoked explicitly and do not expire by duration.
-- Ordinary sessions continue to receive a 12-hour expires_at value.
ALTER TABLE auth_sessions
  ALTER COLUMN expires_at DROP NOT NULL;
