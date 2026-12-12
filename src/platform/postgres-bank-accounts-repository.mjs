/**
 * Bank account ledger repository. Balances are derived from the opening balance
 * plus immutable movements; transfers are represented by paired entries.
 */
export class PostgresBankAccountsRepository {
  constructor(database, { clock = () => new Date() } = {}) {
    if (!database || typeof database.prepare !== "function" || typeof database.batch !== "function") {
      throw new TypeError("A PostgreSQL database adapter is required");
    }
    this.db = database;
    this.clock = clock;
  }

  async queryAll(sql, values = []) {
    const statement = this.db.prepare(sql);
    const result = await (values.length ? statement.bind(...values) : statement).all();
    if (result?.success === false) throw new Error("Bank account query failed");
    return Array.isArray(result?.results) ? result.results : [];
  }

  async queryFirst(sql, values = []) {
    const statement = this.db.prepare(sql);
    return (await (values.length ? statement.bind(...values) : statement).first()) ?? null;
  }

  async listAccounts() {
    const rows = await this.queryAll(`
      SELECT a.id, a.bank_name, a.account_holder, a.account_label,
        a.account_number_last4, a.currency_code, a.opening_balance_minor,
        a.is_active, a.created_at, a.updated_at, c.name AS currency_name,
        c.minor_unit,
        (a.opening_balance_minor + COALESCE(SUM(
          CASE WHEN m.direction = 'inflow' THEN m.amount_minor ELSE -m.amount_minor END
        ),0))::bigint AS balance_minor
      FROM bank_accounts a
      JOIN currencies c ON c.code = a.currency_code
      LEFT JOIN bank_account_movements m ON m.account_id = a.id AND m.movement_type <> 'opening_balance'
      GROUP BY a.id, c.name, c.minor_unit
      ORDER BY a.is_active DESC, a.bank_name, a.account_holder
    `);
    return rows.map(row => ({
      id: String(row.id), bankName: String(row.bank_name),
      accountHolder: String(row.account_holder), accountLabel: String(row.account_label ?? ""),
      accountNumberLast4: String(row.account_number_last4 ?? ""),
      currency: String(row.currency_code), currencyName: String(row.currency_name),
      minorUnit: Number(row.minor_unit ?? 2),
      openingBalanceMinor: Number(row.opening_balance_minor),
      balanceMinor: Number(row.balance_minor), isActive: row.is_active === true,
      createdAt: String(row.created_at), updatedAt: String(row.updated_at),
    }));
  }

  async createAccount(input, actorId = null) {
    const id = String(input.id ?? "").trim();
    const bankName = String(input.bankName ?? "").trim();
    const accountHolder = String(input.accountHolder ?? "").trim();
    const accountLabel = String(input.accountLabel ?? "").trim();
    const last4 = String(input.accountNumberLast4 ?? "").trim();
    const currency = String(input.currency ?? "").trim().toUpperCase();
    const opening = Number(input.openingBalanceMinor ?? 0);
    if (!id || bankName.length < 2 || bankName.length > 80 ||
        accountHolder.length < 2 || accountHolder.length > 120 ||
        accountLabel.length > 80 || (last4 && !/^\\d{4}$/u.test(last4)) ||
        !/^[A-Z]{3}$/u.test(currency) || !Number.isSafeInteger(opening) || opening < 0) {
      throw new TypeError("Los datos de la cuenta bancaria no son válidos");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const created = await this.queryFirst(`
      WITH inserted AS (
        INSERT INTO bank_accounts
          (id, bank_name, account_holder, account_label, account_number_last4,
           currency_code, opening_balance_minor, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?::timestamptz, ?::timestamptz)
        ON CONFLICT (id) DO NOTHING
        RETURNING id
      ), opening AS (
        INSERT INTO bank_account_movements
          (id, account_id, direction, movement_type, amount_minor, currency_code, description, actor_id, created_at)
        SELECT 'bank-opening-' || inserted.id, inserted.id, 'inflow', 'opening_balance',
          ?, ?, 'Saldo inicial', ?, ?::timestamptz
        FROM inserted WHERE ? > 0
        RETURNING id
      ), audit AS (
        INSERT INTO admin_audit_log
          (id, actor_id, action, resource_type, resource_id, metadata_json, created_at)
        SELECT 'audit-bank-account-' || inserted.id, ?, 'bank_account.created', 'bank_account',
          inserted.id, ?::jsonb, ?::timestamptz
        FROM inserted
        RETURNING id
      )
      SELECT id FROM inserted
    `, [
      id, bankName, accountHolder, accountLabel, last4, currency, opening, now, now,
      opening, currency, actorId, now, opening,
      actorId, JSON.stringify({ bankName, currency, openingBalanceMinor: opening }), now,
    ]);
    if (!created?.id) throw new TypeError("Ya existe una cuenta bancaria con ese identificador");
    return (await this.listAccounts()).find(item => item.id === id) ?? null;
  }

  async setAccountActive(id, isActive, actorId = null) {
    if (typeof isActive !== "boolean") throw new TypeError("El estado de la cuenta no es válido");
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const row = await this.queryFirst(`
      UPDATE bank_accounts SET is_active = ?, updated_at = ?::timestamptz
      WHERE id = ? RETURNING id
    `, [isActive, now, String(id)]);
    if (!row) return null;
    await this.queryRun(`INSERT INTO admin_audit_log
      (id, actor_id, action, resource_type, resource_id, metadata_json, created_at)
      VALUES (?, ?, 'bank_account.status_changed', 'bank_account', ?, ?::jsonb, ?::timestamptz)`,
    ["audit-bank-status-" + crypto.randomUUID(), actorId, String(id), JSON.stringify({ isActive }), now]);
    return (await this.listAccounts()).find(item => item.id === String(id)) ?? null;
  }

  async listMovements(accountId, limit = 100) {
    const rows = await this.queryAll(`
      SELECT m.id, m.account_id, m.direction, m.movement_type, m.amount_minor,
        m.currency_code, m.description, m.reference_type, m.reference_id,
        m.transfer_group_id, m.created_at
      FROM bank_account_movements m
      WHERE m.account_id = ?
      ORDER BY m.created_at DESC, m.id DESC
      LIMIT ?
    `, [String(accountId), Math.max(1, Math.min(250, Number(limit) || 100))]);
    return rows.map(row => ({
      id: String(row.id), accountId: String(row.account_id),
      direction: String(row.direction), type: String(row.movement_type),
      amountMinor: Number(row.amount_minor), currency: String(row.currency_code),
      description: String(row.description ?? ""), referenceType: row.reference_type ?? null,
      referenceId: row.reference_id ?? null, transferGroupId: row.transfer_group_id ?? null,
      createdAt: String(row.created_at),
    }));
  }

  async createMovement(input, actorId = null) {
    const id = String(input.id ?? "").trim();
    const accountId = String(input.accountId ?? "").trim();
    const direction = String(input.direction ?? "").trim();
    const type = direction === "inflow" ? "deposit" : "withdrawal";
    const amount = Number(input.amountMinor);
    const description = String(input.description ?? "").trim();
    if (!id || !accountId || !["inflow", "outflow"].includes(direction) ||
        !Number.isSafeInteger(amount) || amount <= 0 || description.length < 2 || description.length > 240) {
      throw new TypeError("Los datos del movimiento bancario no son válidos");
    }
    const account = await this.queryFirst("SELECT currency_code, is_active FROM bank_accounts WHERE id = ?", [accountId]);
    if (!account || account.is_active !== true) throw new TypeError("La cuenta no existe o está inactiva");
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    await this.db.batch([
      this.db.prepare(`INSERT INTO bank_account_movements
        (id, account_id, direction, movement_type, amount_minor, currency_code, description, actor_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?::timestamptz)`)
        .bind(id, accountId, direction, type, amount, String(account.currency_code), description, actorId, now),
      this.db.prepare(`INSERT INTO admin_audit_log
        (id, actor_id, action, resource_type, resource_id, metadata_json, created_at)
        VALUES (?, ?, 'bank_movement.created', 'bank_account', ?, ?::jsonb, ?::timestamptz)`)
        .bind("audit-" + id, actorId, accountId, JSON.stringify({ direction, amountMinor: amount, currency: account.currency_code, type }), now),
    ]);
    return (await this.listMovements(accountId, 1))[0] ?? null;
  }

  async transfer(input, actorId = null) {
    const fromId = String(input.fromAccountId ?? "").trim();
    const toId = String(input.toAccountId ?? "").trim();
    const amount = Number(input.amountMinor);
    const description = String(input.description ?? "Transferencia entre cuentas").trim();
    if (!fromId || !toId || fromId === toId || !Number.isSafeInteger(amount) || amount <= 0 ||
        description.length < 2 || description.length > 240) {
      throw new TypeError("Los datos de la transferencia no son válidos");
    }
    const group = String(input.id ?? crypto.randomUUID());
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const result = await this.queryFirst(`
      WITH locked AS MATERIALIZED (
        SELECT a.id, a.currency_code, a.is_active, a.opening_balance_minor
        FROM bank_accounts a WHERE a.id IN (?, ?) FOR UPDATE
      ), balances AS (
        SELECT l.id, l.currency_code, l.is_active,
          (l.opening_balance_minor + COALESCE(SUM(
            CASE WHEN m.direction = 'inflow' THEN m.amount_minor ELSE -m.amount_minor END
          ),0))::bigint AS balance_minor
        FROM locked l LEFT JOIN bank_account_movements m ON m.account_id = l.id AND m.movement_type <> 'opening_balance'
        GROUP BY l.id, l.currency_code, l.is_active, l.opening_balance_minor
      ), valid AS (
        SELECT source.id AS from_id, target.id AS to_id, source.currency_code
        FROM balances source JOIN balances target ON target.id = ?
        WHERE source.id = ? AND source.is_active = true AND target.is_active = true
          AND source.currency_code = target.currency_code AND source.balance_minor >= ?
      ), debit AS (
        INSERT INTO bank_account_movements
          (id, account_id, direction, movement_type, amount_minor, currency_code, description, transfer_group_id, actor_id, created_at)
        SELECT 'bank-transfer-out-' || ?, from_id, 'outflow', 'transfer_out', ?, currency_code, ?, ?, ?, ?::timestamptz
        FROM valid RETURNING id
      ), credit AS (
        INSERT INTO bank_account_movements
          (id, account_id, direction, movement_type, amount_minor, currency_code, description, transfer_group_id, actor_id, created_at)
        SELECT 'bank-transfer-in-' || ?, to_id, 'inflow', 'transfer_in', ?, currency_code, ?, ?, ?, ?::timestamptz
        FROM valid RETURNING id
      ), audit AS (
        INSERT INTO admin_audit_log
          (id, actor_id, action, resource_type, resource_id, metadata_json, created_at)
        SELECT 'audit-bank-transfer-' || ?, ?, 'bank_transfer.created', 'bank_transfer', ?,
          ?::jsonb, ?::timestamptz FROM valid
        RETURNING id
      )
      SELECT from_id, to_id, currency_code FROM valid
    `, [
      fromId, toId, toId, fromId, amount,
      group, amount, description, group, actorId, now,
      group, amount, description, group, actorId, now,
      group, actorId, group, JSON.stringify({ fromAccountId: fromId, toAccountId: toId, amountMinor: amount }), now,
    ]);
    if (!result) throw new TypeError("La transferencia no se pudo completar: verificá las cuentas, la moneda y el saldo disponible");
    return { transferGroupId: group, fromAccountId: fromId, toAccountId: toId, amountMinor: amount, currency: String(result.currency_code) };
  }

  async queryRun(sql, values = []) {
    const statement = this.db.prepare(sql);
    const result = await (values.length ? statement.bind(...values) : statement).run();
    if (result?.success === false) throw new Error("Bank account write failed");
    return result;
  }
}
