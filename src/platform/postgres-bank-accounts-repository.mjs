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
      LEFT JOIN bank_account_movements m ON m.account_id = a.id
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
        accountLabel.length > 80 || (last4 && !/^\d{4}$/u.test(last4)) ||
        !/^[A-Z]{3}$/u.test(currency) || !Number.isSafeInteger(opening) || opening < 0) {
      throw new TypeError("Los datos de la cuenta bancaria no son válidos");
    }
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    const account = await this.queryFirst(`
      INSERT INTO bank_accounts
        (id, bank_name, account_holder, account_label, account_number_last4,
         currency_code, opening_balance_minor, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?::timestamptz, ?::timestamptz)
      ON CONFLICT (id) DO NOTHING
      RETURNING id
    `, [id, bankName, accountHolder, accountLabel, last4, currency, opening, now, now]);
    if (!account) throw new TypeError("Ya existe una cuenta bancaria con ese identificador");
    if (opening > 0) {
      await this.db.batch([
        this.db.prepare(`INSERT INTO bank_account_movements
          (id, account_id, direction, movement_type, amount_minor, currency_code, description, actor_id, created_at)
          VALUES (?, ?, 'inflow', 'opening_balance', ?, ?, 'Saldo inicial', ?, ?::timestamptz)`)
          .bind("bank-opening-" + id, id, opening, currency, actorId, now),
        this.db.prepare(`INSERT INTO admin_audit_log
          (id, actor_id, action, resource_type, resource_id, metadata_json, created_at)
          VALUES (?, ?, 'bank_account.created', 'bank_account', ?, ?::jsonb, ?::timestamptz)`)
          .bind("audit-bank-account-" + id, actorId, id, JSON.stringify({ bankName, currency, openingBalanceMinor: opening }), now),
      ]);
    } else {
      await this.queryRun(`INSERT INTO admin_audit_log
        (id, actor_id, action, resource_type, resource_id, metadata_json, created_at)
        VALUES (?, ?, 'bank_account.created', 'bank_account', ?, ?::jsonb, ?::timestamptz)`,
      ["audit-bank-account-" + id, actorId, id, JSON.stringify({ bankName, currency, openingBalanceMinor: 0 }), now]);
    }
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
    const accounts = await this.queryAll(`SELECT id, currency_code, is_active
      FROM bank_accounts WHERE id IN (?, ?)`, [fromId, toId]);
    const from = accounts.find(item => item.id === fromId);
    const to = accounts.find(item => item.id === toId);
    if (!from || !to || from.is_active !== true || to.is_active !== true) {
      throw new TypeError("Ambas cuentas deben existir y estar activas");
    }
    if (from.currency_code !== to.currency_code) {
      throw new TypeError("Las transferencias internas deben usar la misma moneda");
    }
    const group = String(input.id ?? crypto.randomUUID());
    const nowValue = this.clock();
    const now = (nowValue instanceof Date ? nowValue : new Date(nowValue)).toISOString();
    await this.db.batch([
      this.db.prepare(`INSERT INTO bank_account_movements
        (id, account_id, direction, movement_type, amount_minor, currency_code, description, transfer_group_id, actor_id, created_at)
        VALUES (?, ?, 'outflow', 'transfer_out', ?, ?, ?, ?, ?, ?::timestamptz)`)
        .bind("bank-transfer-out-" + group, fromId, amount, String(from.currency_code), description, group, actorId, now),
      this.db.prepare(`INSERT INTO bank_account_movements
        (id, account_id, direction, movement_type, amount_minor, currency_code, description, transfer_group_id, actor_id, created_at)
        VALUES (?, ?, 'inflow', 'transfer_in', ?, ?, ?, ?, ?, ?::timestamptz)`)
        .bind("bank-transfer-in-" + group, toId, amount, String(to.currency_code), description, group, actorId, now),
      this.db.prepare(`INSERT INTO admin_audit_log
        (id, actor_id, action, resource_type, resource_id, metadata_json, created_at)
        VALUES (?, ?, 'bank_transfer.created', 'bank_transfer', ?, ?::jsonb, ?::timestamptz)`)
        .bind("audit-bank-transfer-" + group, actorId, group, JSON.stringify({ fromAccountId: fromId, toAccountId: toId, amountMinor: amount, currency: from.currency_code }), now),
    ]);
    return { transferGroupId: group, fromAccountId: fromId, toAccountId: toId, amountMinor: amount, currency: String(from.currency_code) };
  }

  async queryRun(sql, values = []) {
    const statement = this.db.prepare(sql);
    const result = await (values.length ? statement.bind(...values) : statement).run();
    if (result?.success === false) throw new Error("Bank account write failed");
    return result;
  }
}
