-- Perfumería JB — physical cash register sessions, daily counts and reconciliation.
-- Review and apply manually to Neon only after QA and explicit approval.
-- Accounting sales, supplier payment and expense books remain the source of truth.
-- This ledger adds opening/closing counts and non-accounting cash adjustments only.

CREATE TABLE IF NOT EXISTS cash_register_sessions (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  opened_at TIMESTAMPTZ NOT NULL,
  closed_at TIMESTAMPTZ,
  opening_note TEXT NOT NULL DEFAULT '' CHECK (length(opening_note) <= 500),
  closing_note TEXT NOT NULL DEFAULT '' CHECK (length(closing_note) <= 500),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (
    (status = 'open' AND closed_at IS NULL)
    OR (status = 'closed' AND closed_at IS NOT NULL AND closed_at >= opened_at)
  )
);

-- One physical cash drawer session can be open at a time.
CREATE UNIQUE INDEX IF NOT EXISTS idx_cash_register_one_open_session
  ON cash_register_sessions (status) WHERE status = 'open';

CREATE INDEX IF NOT EXISTS idx_cash_register_sessions_opened_at
  ON cash_register_sessions (opened_at DESC);

CREATE TABLE IF NOT EXISTS cash_register_session_balances (
  session_id TEXT NOT NULL REFERENCES cash_register_sessions(id) ON DELETE CASCADE,
  currency_code TEXT NOT NULL REFERENCES currencies(code),
  opening_minor BIGINT NOT NULL CHECK (opening_minor >= 0),
  closing_minor BIGINT,
  expected_minor BIGINT,
  difference_minor BIGINT,
  PRIMARY KEY (session_id, currency_code),
  CHECK (
    (closing_minor IS NULL AND expected_minor IS NULL AND difference_minor IS NULL)
    OR (
      closing_minor IS NOT NULL AND closing_minor >= 0
      AND expected_minor IS NOT NULL AND expected_minor >= 0
      AND difference_minor IS NOT NULL
      AND difference_minor = closing_minor - expected_minor
    )
  )
);

CREATE TABLE IF NOT EXISTS cash_register_movements (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES cash_register_sessions(id) ON DELETE RESTRICT,
  direction TEXT NOT NULL CHECK (direction IN ('inflow', 'outflow')),
  currency_code TEXT NOT NULL REFERENCES currencies(code),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  reason TEXT NOT NULL CHECK (length(btrim(reason)) BETWEEN 2 AND 160),
  notes TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 500),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cash_register_movements_session_date
  ON cash_register_movements (session_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cash_register_session_balances_currency
  ON cash_register_session_balances (currency_code, session_id);
