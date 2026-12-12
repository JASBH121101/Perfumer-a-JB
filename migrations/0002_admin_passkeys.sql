-- MAISON JB — additive schema for administrator Passkeys / WebAuthn.
-- Apply only after the application implementation is reviewed and approved.
-- This migration is intentionally NOT applied to production by this change.

CREATE TABLE IF NOT EXISTS admin_passkey_credentials (
  credential_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  public_key TEXT NOT NULL,
  sign_count BIGINT NOT NULL DEFAULT 0 CHECK (sign_count >= 0),
  transports_json TEXT NOT NULL DEFAULT '[]',
  device_type TEXT,
  backed_up SMALLINT NOT NULL DEFAULT 0 CHECK (backed_up IN (0, 1)),
  credential_name TEXT NOT NULL DEFAULT 'Dispositivo sin nombre',
  created_at TEXT NOT NULL,
  last_used_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_admin_passkey_credentials_user_id
  ON admin_passkey_credentials(user_id);

CREATE TABLE IF NOT EXISTS admin_webauthn_challenges (
  flow_id_hash TEXT PRIMARY KEY,
  challenge_hash TEXT NOT NULL,
  user_id TEXT REFERENCES admin_users(id) ON DELETE CASCADE,
  session_token_hash TEXT,
  purpose TEXT NOT NULL CHECK (purpose IN ('registration', 'authentication')),
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_admin_webauthn_challenges_expiry
  ON admin_webauthn_challenges(expires_at);
