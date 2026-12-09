import {
  DEFAULT_AFTER_SALES_POLICY,
  normalizeAfterSalesPolicy,
} from "../domain/after-sales-policy.mjs";

function statement(database, sql, values = []) {
  const query = database.prepare(sql);
  return values.length ? query.bind(...values) : query;
}
function mapPolicy(row) {
  if (!row) return { ...DEFAULT_AFTER_SALES_POLICY, updatedAt: null };
  return {
    returnWindowDays: row.return_window_days == null ? null : Number(row.return_window_days),
    returnTerms: String(row.return_terms || ""),
    exchangeWindowDays: row.exchange_window_days == null ? null : Number(row.exchange_window_days),
    exchangeTerms: String(row.exchange_terms || ""),
    warrantyWindowDays: row.warranty_window_days == null ? null : Number(row.warranty_window_days),
    warrantyTerms: String(row.warranty_terms || ""),
    contactInstructions: String(row.contact_instructions || ""),
    isPublished: row.is_published === true,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
  };
}

export class PostgresAfterSalesPolicyRepository {
  constructor(database, { clock = () => new Date() } = {}) {
    if (!database || typeof database.prepare !== "function") {
      throw new TypeError("A PostgreSQL database adapter is required");
    }
    this.db = database;
    this.clock = clock;
  }

  async getAdminPolicy() {
    const row = await statement(this.db,
      "SELECT return_window_days, return_terms, exchange_window_days, exchange_terms, " +
      "warranty_window_days, warranty_terms, contact_instructions, is_published, updated_at " +
      "FROM storefront_after_sales_policy WHERE id = 1").first();
    return mapPolicy(row);
  }

  async getPublicPolicy() {
    const row = await statement(this.db,
      "SELECT return_window_days, return_terms, exchange_window_days, exchange_terms, " +
      "warranty_window_days, warranty_terms, contact_instructions, is_published, updated_at " +
      "FROM storefront_after_sales_policy WHERE id = 1 AND is_published = TRUE").first();
    return row ? mapPolicy(row) : null;
  }

  async savePolicy(input, { actorId = null } = {}) {
    const policy = normalizeAfterSalesPolicy(input);
    const clockValue = this.clock();
    const updatedAt = (clockValue instanceof Date ? clockValue : new Date(clockValue)).toISOString();
    const normalizedActor = actorId == null ? null : String(actorId).trim().slice(0, 128) || null;
    const row = await statement(this.db,
      "INSERT INTO storefront_after_sales_policy " +
      "(id, return_window_days, return_terms, exchange_window_days, exchange_terms, " +
      "warranty_window_days, warranty_terms, contact_instructions, is_published, updated_by, updated_at) " +
      "VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) " +
      "ON CONFLICT (id) DO UPDATE SET " +
      "return_window_days = EXCLUDED.return_window_days, return_terms = EXCLUDED.return_terms, " +
      "exchange_window_days = EXCLUDED.exchange_window_days, exchange_terms = EXCLUDED.exchange_terms, " +
      "warranty_window_days = EXCLUDED.warranty_window_days, warranty_terms = EXCLUDED.warranty_terms, " +
      "contact_instructions = EXCLUDED.contact_instructions, is_published = EXCLUDED.is_published, " +
      "updated_by = EXCLUDED.updated_by, updated_at = EXCLUDED.updated_at " +
      "RETURNING return_window_days, return_terms, exchange_window_days, exchange_terms, " +
      "warranty_window_days, warranty_terms, contact_instructions, is_published, updated_at",
      [policy.returnWindowDays, policy.returnTerms, policy.exchangeWindowDays, policy.exchangeTerms,
        policy.warrantyWindowDays, policy.warrantyTerms, policy.contactInstructions, policy.isPublished,
        normalizedActor, updatedAt]).first();
    if (!row) throw new Error("After-sales policy could not be saved");
    return mapPolicy(row);
  }
}
