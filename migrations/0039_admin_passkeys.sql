-- MAISON JB — Owner/admin passkeys (WebAuthn)
-- Additive compatibility migration for the existing, empty legacy credential table.
-- Public keys and metadata are stored; biometric templates and private keys remain on the device.

-- The legacy admin_passkey_credentials table already exists in Neon with sign_count and
-- credential_name. Evolve it in place; never replace it or drop existing columns/data.
ALTER TABLE admin_passkey_credentials
  ADD COLUMN IF NOT EXISTS rp_id TEXT;

-- Legacy rows predate RP binding. The current production table was verified empty
-- before preparing this migration; retain a deterministic fallback for any legacy row.
UPDATE admin_passkey_credentials
SET rp_id = 'perfumeria-jb.pages.dev'
WHERE rp_id IS NULL;

ALTER TABLE admin_passkey_credentials
  ALTER COLUMN rp_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_admin_passkey_credentials_user_created
  ON admin_passkey_credentials(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_passkey_credentials_rp
  ON admin_passkey_credentials(rp_id, credential_id);

CREATE TABLE IF NOT EXISTS admin_passkey_challenges (
  challenge_hash TEXT PRIMARY KEY,
  purpose TEXT NOT NULL CHECK (purpose IN ('registration', 'authentication')),
  user_id TEXT REFERENCES admin_users(id) ON DELETE CASCADE,
  rp_id TEXT NOT NULL,
  origin TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  consumed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_admin_passkey_challenges_expiry
  ON admin_passkey_challenges(expires_at);
