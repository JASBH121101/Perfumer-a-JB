-- MAISON JB — Owner/admin passkeys (WebAuthn)
-- Additive schema only. Apply after review; do not execute automatically in production.
-- Passkey public keys and metadata are stored; biometric templates never leave the device.

CREATE TABLE IF NOT EXISTS admin_passkey_credentials (
  credential_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  rp_id TEXT NOT NULL,
  public_key TEXT NOT NULL,
  counter BIGINT NOT NULL DEFAULT 0 CHECK (counter >= 0),
  transports_json TEXT NOT NULL DEFAULT '[]',
  device_type TEXT NOT NULL CHECK (device_type IN ('singleDevice', 'multiDevice')),
  backed_up SMALLINT NOT NULL DEFAULT 0 CHECK (backed_up IN (0, 1)),
  label TEXT NOT NULL DEFAULT 'Este dispositivo',
  created_at TEXT NOT NULL,
  last_used_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_admin_passkey_credentials_user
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
