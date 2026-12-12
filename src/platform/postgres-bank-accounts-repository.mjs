function statement(database, sql, values = []) {
  const query = database.prepare(sql);
  return values.length ? query.bind(...values) : query;
}

function rows(result) {
  return Array.isArray(result?.results) ? result.results : [];
}

function requiredText(value, label, maxLength) {
  const text = String(value ?? "").trim();
  if (!text || text.length > maxLength) throw new TypeError(label + " no es válido");
  return text;
}

function safeInteger(value, label, { minimum = 0 } = {}) {
  const numeric = Number(value);
  if (!Number.isSafeInteger(numeric) || numeric < minimum) throw new TypeError(label + " no es válido");
  return numeric;
}

function isoTimestamp(clock) {
  const value = clock();
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Fecha bancaria no válida");
  return date.toISOString();
}

export class BankAccountConflictError extends Error {
  constructor(message = "La cuenta bancaria cambió o ya no está disponible.") {
    super(message);
    this.name = "BankAccountConflictError";
  }
}

export class PostgresBankAccountsRepository {
  constructor(database, { clock = () => new Date(), idFactory = () => globalThis.crypto.randomUUID() } = {}) {
    if (!database || typeof database.prepare !== "function" || typeof database.batch !== "function") {
      throw new TypeError("A PostgreSQL database adapter is required");
    }
    this.db = database;
    this.clock = clock;
    this.idFactory = idFactory;
  }

  async queryAll(sql, values = []) {
    const result = await statement(this.db, sql, values).all();
    if (result?.success === false) throw new Error("PostgreSQL bank-account query failed");
    return rows(result);
  }

  async queryFirst(sql, values = []) {
    const result = await statement(this.db, sql, values).first();
    return result ?? null;
  }

  async listAccounts({ includeInactive = true } = {}) {
    const rows = await this.queryAll(`
      SELECT a.id, a.bank_name, a.account_holder, a.account_suffix, a.currency_code,
        a.opening_balance_minor, a.current_balance_minor, a.is_active, a.created_at, a.updated_at,
        c.name AS currency_name, c.minor_unit,
        COUNT(m.id)::integer AS movement_count
      FROM public.bank_accounts a
      JOIN public.currencies c ON c.code = a.currency_code
      LEFT JOIN public.bank_account_movements m ON m.account_id = a.id
      ${includeInactive ? "" : "WHERE a.is_active = 1"}
      GROUP BY a.id, c.code, c.name, c.minor_unit
      ORDER BY a.is_active DESC, a.bank_name, a.currency_code, a.account_suffix
    `);
    return rows.map(row => ({
      id: String(row.id),
      bankName: String(row.bank_name),
      accountHolder: String(row.account_holder),
      accountSuffix: String(row.account_suffix ?? ""),
      currency: String(row.currency_code),
      currencyName: String(row.currency_name),
      minorUnit: Number(row.minor_unit),
      openingBalanceMinor: Number(row.opening_balance_minor),
      currentBalanceMinor: Number(row.current_balance_minor),
      openingBalance: Number(row.opening_balance_minor) / (10 ** Number(row.minor_unit)),
      currentBalance: Number(row.current_balance_minor) / (10 ** Number(row.minor_unit)),
      isActive: Number(row.is_active) === 1,
      movementCount: Number(row.movement_count),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    }));
  }

  async listAccountOptions({ currency = null } = {}) {
    const normalizedCurrency = currency == null ? null : String(currency).trim().toUpperCase();
    const rows = await this.queryAll(`
      SELECT id, bank_name, account_holder, account_suffix, currency_code
      FROM public.bank_accounts
      WHERE is_active = 1 AND (?::text IS NULL OR currency_code = ?)
      ORDER BY bank_name, currency_code, account_suffix
    `, [normalizedCurrency, normalizedCurrency]);
    return rows.map(row => ({
      id: String(row.id),
      bankName: String(row.bank_name),
      accountHolder: String(row.account_holder),
      accountSuffix: String(row.account_suffix ?? ""),
      currency: String(row.currency_code),
      label: String(row.bank_name) + " · " + String(row.currency_code) +
        (row.account_suffix ? " · •••• " + String(row.account_suffix) : ""),
    }));
  }

  async createAccount(input, { actorId = null } = {}) {
    const id = requiredText(input?.id ?? this.idFactory(), "ID de cuenta", 128);
    const bankName = requiredText(input?.bankName, "Banco", 60);
    const accountHolder = requiredText(input?.accountHolder, "Titular", 120);
    const accountSuffix = String(input?.accountSuffix ?? "").trim();
    if (!/^[0-9]{0,4}$/u.test(accountSuffix)) throw new TypeError("Ingresá únicamente los últimos cuatro dígitos");
    const currency = String(input?.currency ?? "").trim().toUpperCase();
    if (!/^[A-Z]{3}$/u.test(currency)) throw new TypeError("Moneda bancaria no válida");
    const openingBalanceMinor = safeInteger(input?.openingBalanceMinor ?? 0, "Saldo inicial");
    const now = isoTimestamp(this.clock);
    const row = await this.queryFirst(`
      INSERT INTO public.bank_accounts
        (id, bank_name, account_holder, account_suffix, currency_code,
         opening_balance_minor, current_balance_minor, is_active, created_by, created_at, updated_at)
      SELECT ?, ?, ?, ?, c.code, ?, ?, 1, ?, ?, ?
      FROM public.currencies c
      WHERE c.code = ? AND c.is_enabled = 1
      RETURNING id
    `, [id, bankName, accountHolder, accountSuffix, openingBalanceMinor,
      openingBalanceMinor, actorId, now, now, currency]);
    if (!row?.id) throw new TypeError("La moneda seleccionada no está habilitada");
    return (await this.listAccounts()).find(account => account.id === id) ?? null;
  }

  async setAccountActive(accountId, isActive) {
    if (typeof isActive !== "boolean") throw new TypeError("El estado de la cuenta no es válido");
    const now = isoTimestamp(this.clock);
    const row = await this.queryFirst(`
      UPDATE public.bank_accounts SET is_active = ?, updated_at = ?
      WHERE id = ? RETURNING id
    `, [isActive ? 1 : 0, now, String(accountId)]);
    if (!row?.id) return null;
    return (await this.listAccounts()).find(account => account.id === String(accountId)) ?? null;
  }

  async recordManualMovement(input, { actorId = null } = {}) {
    const accountId = requiredText(input?.accountId, "Cuenta bancaria", 128);
    const direction = String(input?.direction ?? "").trim().toLowerCase();
    if (!["inflow", "outflow"].includes(direction)) throw new TypeError("Tipo de movimiento no válido");
    const amountMinor = safeInteger(input?.amountMinor, "Importe", { minimum: 1 });
    const description = requiredText(input?.description, "Concepto", 160);
    const occurredAt = requiredText(input?.occurredAt ?? isoTimestamp(this.clock), "Fecha", 40);
    const account = await this.queryFirst("SELECT currency_code FROM public.bank_accounts WHERE id = ? AND is_active = 1", [accountId]);
    if (!account) return null;
    const id = requiredText(input?.id ?? this.idFactory(), "ID de movimiento", 128);
    const createdAt = isoTimestamp(this.clock);
    const row = await this.queryFirst(`
      INSERT INTO public.bank_account_movements
        (id, account_id, currency_code, direction, amount_minor, description,
         source_type, source_id, occurred_at, created_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 'manual', NULL, ?, ?, ?)
      RETURNING id
    `, [id, accountId, account.currency_code, direction, amountMinor, description, occurredAt, actorId, createdAt]);
    if (!row?.id) throw new BankAccountConflictError();
    return this.getAccountMovements(accountId, { limit: 1 });
  }

  async createTransfer(input, { actorId = null } = {}) {
    const fromAccountId = requiredText(input?.fromAccountId, "Cuenta de origen", 128);
    const toAccountId = requiredText(input?.toAccountId, "Cuenta de destino", 128);
    if (fromAccountId === toAccountId) throw new TypeError("Elegí dos cuentas distintas");
    const amountMinor = safeInteger(input?.amountMinor, "Importe", { minimum: 1 });
    const description = String(input?.description ?? "Transferencia entre cuentas").trim().slice(0, 160);
    const transferredAt = requiredText(input?.transferredAt ?? isoTimestamp(this.clock), "Fecha", 40);
    const [id, outId, inId] = [this.idFactory(), this.idFactory(), this.idFactory()];
    const createdAt = isoTimestamp(this.clock);
    const rows = await this.queryAll(`
      WITH accounts AS (
        SELECT a.id, a.currency_code
        FROM public.bank_accounts a
        WHERE a.id IN (?, ?) AND a.is_active = 1
      ), validated AS (
        SELECT MIN(currency_code) AS currency_code
        FROM accounts
        HAVING COUNT(*) = 2 AND COUNT(DISTINCT currency_code) = 1
      ), transfer AS (
        INSERT INTO public.bank_account_transfers
          (id, from_account_id, to_account_id, currency_code, amount_minor,
           description, transferred_at, created_by, created_at)
        SELECT ?, ?, ?, validated.currency_code, ?, ?, ?, ?, ?
        FROM validated
        RETURNING id, currency_code
      ), movements AS (
        INSERT INTO public.bank_account_movements
          (id, account_id, currency_code, direction, amount_minor, description,
           source_type, source_id, transfer_id, occurred_at, created_by, created_at)
        SELECT ?, ?, transfer.currency_code, 'outflow', ?, ?, 'transfer', transfer.id,
          transfer.id, ?, ?, ?
        FROM transfer
        UNION ALL
        SELECT ?, ?, transfer.currency_code, 'inflow', ?, ?, 'transfer', transfer.id,
          transfer.id, ?, ?, ?
        FROM transfer
        RETURNING id
      )
      SELECT transfer.id
      FROM transfer
      WHERE (SELECT COUNT(*) FROM movements) = 2
    `, [
      fromAccountId, toAccountId,
      id, fromAccountId, toAccountId, amountMinor, description, transferredAt, actorId, createdAt,
      outId, fromAccountId, amountMinor, "Transferencia enviada · " + description, transferredAt, actorId, createdAt,
      inId, toAccountId, amountMinor, "Transferencia recibida · " + description, transferredAt, actorId, createdAt,
    ]);
    if (!rows.length) throw new BankAccountConflictError("Verificá que ambas cuentas estén activas, tengan la misma moneda y que exista saldo suficiente.");
    return { transferId: id, accounts: await this.listAccounts() };
  }

  async getAccountMovements(accountId, { limit = 100 } = {}) {
    const safeLimit = Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 300) : 100;
    const rows = await this.queryAll(`
      SELECT m.id, m.account_id, m.currency_code, m.direction, m.amount_minor,
        m.description, m.source_type, m.source_id, m.transfer_id,
        m.occurred_at, m.created_at, a.bank_name, a.account_suffix, c.minor_unit
      FROM public.bank_account_movements m
      JOIN public.bank_accounts a ON a.id = m.account_id
      JOIN public.currencies c ON c.code = m.currency_code
      WHERE m.account_id = ?
      ORDER BY m.occurred_at DESC, m.created_at DESC, m.id DESC
      LIMIT ?
    `, [String(accountId), safeLimit]);
    return rows.map(row => ({
      id: String(row.id), accountId: String(row.account_id), bankName: String(row.bank_name),
      accountSuffix: String(row.account_suffix ?? ""), currency: String(row.currency_code),
      direction: String(row.direction), amountMinor: Number(row.amount_minor),
      amount: Number(row.amount_minor) / (10 ** Number(row.minor_unit)),
      description: String(row.description), sourceType: String(row.source_type),
      sourceId: row.source_id == null ? null : String(row.source_id),
      transferId: row.transfer_id == null ? null : String(row.transfer_id),
      occurredAt: String(row.occurred_at), createdAt: String(row.created_at),
    }));
  }
}
