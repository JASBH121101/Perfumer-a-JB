function requiredText(value, label, max = 120) {
  const text = String(value ?? "").trim().replace(/\s+/gu, " ");
  if (text.length < 2 || text.length > max) throw new TypeError(label + " debe contener entre 2 y " + max + " caracteres");
  return text;
}
function timestamp(clock) {
  const value = clock();
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("La fecha del movimiento bancario no es válida");
  return date.toISOString();
}
function actorFields(actor = {}) {
  return {
    id: actor?.id == null ? null : String(actor.id),
    label: String(actor?.displayName ?? "").trim().slice(0, 120),
  };
}
function amountMinor(value) {
  const amount = Number(value);
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new TypeError("El importe debe ser mayor que cero");
  return amount;
}
function mapTransaction(row) {
  const minorUnit = Number(row.minor_unit ?? 2);
  const scale = 10 ** minorUnit;
  return {
    id: String(row.id),
    bankAccountId: String(row.bank_account_id),
    bankName: String(row.bank_name ?? ""),
    accountAlias: String(row.account_alias ?? ""),
    currency: String(row.currency_code),
    direction: String(row.direction),
    transactionType: String(row.transaction_type),
    amount: Number(row.amount_minor) / scale,
    amountMinor: Number(row.amount_minor),
    description: String(row.description),
    sourceType: String(row.source_type),
    sourceId: row.source_id == null ? null : String(row.source_id),
    transferId: row.transfer_id == null ? null : String(row.transfer_id),
    createdAt: String(row.created_at),
    actorLabel: String(row.actor_label ?? ""),
  };
}

export class PostgresBankAccountRepository {
  constructor(database, { clock = () => new Date(), idFactory = () => globalThis.crypto.randomUUID() } = {}) {
    if (!database || typeof database.prepare !== "function" || typeof database.batch !== "function") {
      throw new TypeError("A PostgreSQL database adapter is required");
    }
    this.db = database;
    this.clock = clock;
    this.idFactory = idFactory;
  }

  async queryAll(sql, values = []) {
    const statement = this.db.prepare(sql);
    const bound = values.length ? statement.bind(...values) : statement;
    const result = await bound.all();
    if (result?.success === false) throw new Error("PostgreSQL query failed");
    return Array.isArray(result?.results) ? result.results : [];
  }

  async queryFirst(sql, values = []) {
    const statement = this.db.prepare(sql);
    const bound = values.length ? statement.bind(...values) : statement;
    return (await bound.first()) ?? null;
  }

  async listAccounts() {
    const rows = await this.queryAll(`
      SELECT a.id, a.bank_name, a.holder_name, a.account_alias, a.currency_code,
        a.is_active, a.created_at, a.updated_at, c.name AS currency_name,
        c.minor_unit,
        COALESCE(SUM(CASE WHEN t.direction = 'inflow' THEN t.amount_minor ELSE -t.amount_minor END), 0)::bigint AS balance_minor,
        COUNT(t.id)::integer AS movement_count
      FROM bank_accounts a
      JOIN currencies c ON c.code = a.currency_code
      LEFT JOIN bank_transactions t ON t.bank_account_id = a.id
      GROUP BY a.id, c.name, c.minor_unit
      ORDER BY a.is_active DESC, a.bank_name, a.account_alias
    `);
    return rows.map(row => {
      const minorUnit = Number(row.minor_unit ?? 2);
      const scale = 10 ** minorUnit;
      return {
        id: String(row.id),
        bankName: String(row.bank_name),
        holderName: String(row.holder_name),
        accountAlias: String(row.account_alias),
        currency: String(row.currency_code),
        currencyName: String(row.currency_name),
        minorUnit,
        isActive: Number(row.is_active) === 1,
        balance: Number(row.balance_minor ?? 0) / scale,
        balanceMinor: Number(row.balance_minor ?? 0),
        movementCount: Number(row.movement_count ?? 0),
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
      };
    });
  }

  async listAccountOptions() {
    const rows = await this.queryAll(`
      SELECT id, bank_name, account_alias, currency_code
      FROM bank_accounts
      WHERE is_active = 1
      ORDER BY bank_name, account_alias, id
    `);
    return rows.map(row => ({
      id: String(row.id),
      bankName: String(row.bank_name),
      accountAlias: String(row.account_alias),
      currency: String(row.currency_code),
      isActive: true,
    }));
  }

  async listTransactions({ accountId = null, limit = 100 } = {}) {
    const safeLimit = Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 200) : 100;
    const filters = [];
    const values = [];
    if (accountId) { filters.push("t.bank_account_id = ?"); values.push(String(accountId)); }
    const rows = await this.queryAll(`
      SELECT t.*, a.bank_name, a.account_alias, c.minor_unit
      FROM bank_transactions t
      JOIN bank_accounts a ON a.id = t.bank_account_id
      JOIN currencies c ON c.code = t.currency_code
      ${filters.length ? "WHERE " + filters.join(" AND ") : ""}
      ORDER BY t.created_at DESC, t.id DESC
      LIMIT ?
    `, [...values, safeLimit]);
    return rows.map(row => mapTransaction(row));
  }

  async createAccount(input, actor = {}) {
    const id = String(input?.id ?? "").trim();
    if (!id || id.length > 128) throw new TypeError("El identificador de la cuenta no es válido");
    const bankName = requiredText(input.bankName, "El banco", 80);
    const holderName = requiredText(input.holderName, "El titular", 120);
    const accountAlias = requiredText(input.accountAlias, "El nombre interno de la cuenta", 80);
    const currency = String(input.currency ?? "").trim().toUpperCase();
    const currencyRow = await this.queryFirst(
      "SELECT code, minor_unit FROM currencies WHERE code = ? AND is_enabled = 1", [currency],
    );
    if (!currencyRow) throw new TypeError("Seleccioná una moneda habilitada");
    const minorUnit = Number(currencyRow.minor_unit ?? 2);
    const scale = 10 ** minorUnit;
    const opening = Number(input.openingBalance ?? 0);
    if (!Number.isFinite(opening) || opening < 0 || opening > 999999999 ||
        Math.abs(Math.round(opening * scale) / scale - opening) > 1e-8) {
      throw new TypeError("El saldo inicial no es válido para " + currency);
    }
    const openingMinor = Math.round(opening * scale);
    const now = timestamp(this.clock);
    const actorValue = actorFields(actor);
    const statements = [this.db.prepare(`
      INSERT INTO bank_accounts
        (id, bank_name, holder_name, account_alias, currency_code, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 1, ?, ?)
      RETURNING id
    `).bind(id, bankName, holderName, accountAlias, currency, now, now)];
    if (openingMinor > 0) {
      statements.push(this.db.prepare(`
        INSERT INTO bank_transactions
          (id, bank_account_id, currency_code, direction, transaction_type, amount_minor,
           description, source_type, source_id, actor_user_id, actor_label, created_at)
        VALUES (?, ?, ?, 'inflow', 'opening_balance', ?, 'Saldo inicial', 'opening_balance', ?, ?, ?, ?)
        RETURNING id
      `).bind(
        "bank-opening-" + id, id, currency, openingMinor, "opening-" + id,
        actorValue.id, actorValue.label, now,
      ));
    }
    statements.push(this.db.prepare(`
      INSERT INTO security_audit_log
        (id, actor_user_id, actor_label, action, resource_type, resource_id, outcome, metadata, occurred_at)
      VALUES (?, ?, ?, 'bank_account.created', 'bank_account', ?, 'success', ?::jsonb, ?::timestamptz)
    `).bind(
      String(this.idFactory()), actorValue.id, actorValue.label, id,
      JSON.stringify({ bankName, currency, accountAlias, openingBalance: opening }), now,
    ));
    await this.db.batch(statements);
    return (await this.listAccounts()).find(account => account.id === id) ?? null;
  }

  async recordMovement(accountId, input, actor = {}) {
    const account = await this.queryFirst(
      "SELECT id, currency_code, is_active, (SELECT minor_unit FROM currencies WHERE code = currency_code) AS minor_unit FROM bank_accounts WHERE id = ?",
      [String(accountId)],
    );
    if (!account) return null;
    if (Number(account.is_active) !== 1) throw new TypeError("La cuenta bancaria está inactiva");
    const direction = String(input?.direction ?? "").trim().toLowerCase();
    if (!["inflow", "outflow"].includes(direction)) throw new TypeError("Seleccioná entrada o salida");
    const transactionType = direction === "inflow" ? "deposit" : "withdrawal";
    const reason = requiredText(input.description, "La descripción", 160);
    const scale = 10 ** Number(account.minor_unit ?? 2);
    const numeric = Number(input.amount);
    if (!Number.isFinite(numeric) || numeric <= 0 || numeric > 999999999 ||
        Math.abs(Math.round(numeric * scale) / scale - numeric) > 1e-8) {
      throw new TypeError("El importe no es válido para " + account.currency_code);
    }
    const amount = Math.round(numeric * scale);
    const now = timestamp(this.clock);
    const id = String(input.id ?? this.idFactory());
    const actorValue = actorFields(actor);
    const result = await this.queryFirst(`
      WITH locked_account AS (
        SELECT id, currency_code, is_active FROM bank_accounts WHERE id = ? FOR UPDATE
      ),
      balance AS (
        SELECT COALESCE(SUM(CASE WHEN direction = 'inflow' THEN amount_minor ELSE -amount_minor END), 0)::bigint AS current_minor
        FROM bank_transactions WHERE bank_account_id = ?
      ),
      inserted AS (
        INSERT INTO bank_transactions
          (id, bank_account_id, currency_code, direction, transaction_type, amount_minor,
           description, source_type, source_id, actor_user_id, actor_label, created_at)
        SELECT ?, a.id, a.currency_code, ?, ?, ?, ?, 'manual', ?, ?, ?, ?
        FROM locked_account a CROSS JOIN balance b
        WHERE a.id = ? AND a.is_active = 1
          AND (? = 'inflow' OR b.current_minor >= ?)
        RETURNING id
      ),
      audited AS (
        INSERT INTO security_audit_log
          (id, actor_user_id, actor_label, action, resource_type, resource_id, outcome, metadata, occurred_at)
        SELECT ?, ?, ?, 'bank_transaction.created', 'bank_transaction', inserted.id,
          'success', ?::jsonb, ?::timestamptz
        FROM inserted RETURNING id
      )
      SELECT id FROM inserted
    `, [
      String(accountId), String(accountId), id, direction, transactionType, amount, reason, id,
      actorValue.id, actorValue.label, now, String(accountId), direction, amount,
      String(this.idFactory()), actorValue.id, actorValue.label,
      JSON.stringify({ direction, amount, currency: account.currency_code, description: reason }), now,
    ]);
    if (!result?.id) throw new TypeError("Fondos insuficientes o la cuenta cambió de estado; actualizá el saldo e intentá de nuevo");
    return (await this.listTransactions({ accountId, limit: 10 })).find(item => item.id === id) ?? null;
  }

  async transferFunds(input, actor = {}) {
    const fromId = String(input?.fromAccountId ?? "").trim();
    const toId = String(input?.toAccountId ?? "").trim();
    if (!fromId || !toId || fromId === toId) throw new TypeError("Seleccioná dos cuentas bancarias diferentes");
    const description = requiredText(input.description || "Transferencia entre cuentas", "La descripción", 160);
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999) throw new TypeError("El importe de transferencia no es válido");
    const from = await this.queryFirst("SELECT currency_code, (SELECT minor_unit FROM currencies WHERE code = currency_code) AS minor_unit FROM bank_accounts WHERE id = ?", [fromId]);
    const to = await this.queryFirst("SELECT currency_code FROM bank_accounts WHERE id = ?", [toId]);
    if (!from || !to) throw new TypeError("Una de las cuentas no existe");
    if (from.currency_code !== to.currency_code) throw new TypeError("Las transferencias internas deben usar la misma moneda; registrá un cambio de divisa por separado");
    const scale = 10 ** Number(from.minor_unit ?? 2);
    if (Math.abs(Math.round(amount * scale) / scale - amount) > 1e-8) throw new TypeError("El importe no respeta los decimales de " + from.currency_code);
    const amountValue = Math.round(amount * scale);
    const now = timestamp(this.clock);
    const transferId = String(input.transferId ?? this.idFactory());
    const debitId = "bank-transfer-out-" + transferId;
    const creditId = "bank-transfer-in-" + transferId;
    const actorValue = actorFields(actor);
    const result = await this.queryFirst(`
      WITH locked AS (
        SELECT id, currency_code, is_active
        FROM bank_accounts
        WHERE id IN (?, ?)
        ORDER BY id
        FOR UPDATE
      ),
      current_balance AS (
        SELECT COALESCE(SUM(CASE WHEN direction = 'inflow' THEN amount_minor ELSE -amount_minor END), 0)::bigint AS amount_minor
        FROM bank_transactions WHERE bank_account_id = ?
      ),
      debit AS (
        INSERT INTO bank_transactions
          (id, bank_account_id, currency_code, direction, transaction_type, amount_minor,
           description, source_type, source_id, transfer_id, actor_user_id, actor_label, created_at)
        SELECT ?, f.id, f.currency_code, 'outflow', 'transfer_out', ?, ?, 'internal_transfer',
          ?, ?, ?, ?, ?
        FROM locked f CROSS JOIN locked t CROSS JOIN current_balance b
        WHERE f.id = ? AND t.id = ? AND f.is_active = 1 AND t.is_active = 1
          AND f.currency_code = t.currency_code AND b.amount_minor >= ?
        RETURNING id
      ),
      credit AS (
        INSERT INTO bank_transactions
          (id, bank_account_id, currency_code, direction, transaction_type, amount_minor,
           description, source_type, source_id, transfer_id, actor_user_id, actor_label, created_at)
        SELECT ?, t.id, t.currency_code, 'inflow', 'transfer_in', ?, ?, 'internal_transfer',
          ?, ?, ?, ?, ?
        FROM locked t CROSS JOIN debit
        WHERE t.id = ? RETURNING id
      ),
      audited AS (
        INSERT INTO security_audit_log
          (id, actor_user_id, actor_label, action, resource_type, resource_id, outcome, metadata, occurred_at)
        SELECT ?, ?, ?, 'bank_transfer.created', 'bank_transfer', ?,
          'success', ?::jsonb, ?::timestamptz
        FROM debit CROSS JOIN credit RETURNING id
      )
      SELECT debit.id AS debit_id, credit.id AS credit_id FROM debit CROSS JOIN credit
    `, [
      fromId, toId, fromId, debitId, amountValue, description, "transfer-out-" + transferId,
      transferId, actorValue.id, actorValue.label, now, fromId, toId, amountValue,
      creditId, amountValue, description, "transfer-in-" + transferId, transferId,
      actorValue.id, actorValue.label, now, toId,
      String(this.idFactory()), actorValue.id, actorValue.label, transferId,
      JSON.stringify({ fromAccountId: fromId, toAccountId: toId, amount, currency: from.currency_code }), now,
    ]);
    if (!result?.debit_id || !result?.credit_id) {
      throw new TypeError("No se pudo transferir: verificá moneda, estado de las cuentas y saldo disponible");
    }
    return { transferId, fromAccountId: fromId, toAccountId: toId, amount, currency: from.currency_code };
  }

  async setAccountActive(accountId, isActive, actor = {}) {
    if (typeof isActive !== "boolean") throw new TypeError("El estado de la cuenta no es válido");
    const account = await this.queryFirst("SELECT id FROM bank_accounts WHERE id = ?", [String(accountId)]);
    if (!account) return null;
    const now = timestamp(this.clock);
    const actorValue = actorFields(actor);
    const results = await this.db.batch([
      this.db.prepare("UPDATE bank_accounts SET is_active = ?, updated_at = ? WHERE id = ? RETURNING id")
        .bind(isActive ? 1 : 0, now, String(accountId)),
      this.db.prepare(`
        INSERT INTO security_audit_log
          (id, actor_user_id, actor_label, action, resource_type, resource_id, outcome, metadata, occurred_at)
        VALUES (?, ?, ?, 'bank_account.status_changed', 'bank_account', ?, 'success', ?::jsonb, ?::timestamptz)
      `).bind(String(this.idFactory()), actorValue.id, actorValue.label, String(accountId),
        JSON.stringify({ isActive }), now),
    ]);
    if (Number(results?.[0]?.meta?.changes ?? 0) !== 1) return null;
    return (await this.listAccounts()).find(item => item.id === String(accountId)) ?? null;
  }
}
