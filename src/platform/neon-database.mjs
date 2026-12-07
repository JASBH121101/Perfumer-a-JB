function toPostgresSql(statement) {
  let index = 0;
  return String(statement)
    .replace(/\?/gu, () => "$" + (++index))
    .replace(/\s+COLLATE\s+NOCASE/giu, "");
}

/** D1-shaped adapter over a connected Neon PostgreSQL Client. */
export class NeonDatabase {
  constructor(client) {
    if (!client || typeof client.query !== "function") {
      throw new TypeError("A connected Neon PostgreSQL client is required");
    }
    this.client = client;
  }

  prepare(statement) {
    const sql = toPostgresSql(statement);
    let values = [];
    const adapter = this;
    return {
      sql,
      get values() { return values; },
      bind(...parameters) { values = parameters; return this; },
      async all() {
        const result = await adapter.client.query(sql, values);
        return { success: true, results: result.rows || [] };
      },
      async first() {
        const result = await adapter.client.query(sql, values);
        return result.rows?.[0] ?? null;
      },
      async run() {
        const result = await adapter.client.query(sql, values);
        return { success: true, meta: { changes: Number(result.rowCount ?? 0) }, results: result.rows || [] };
      },
    };
  }

  async batch(statements, { validateResults } = {}) {
    if (!Array.isArray(statements) || statements.length === 0) return [];
    await this.client.query("BEGIN");
    try {
      const results = [];
      for (const statement of statements) {
        const result = await this.client.query(statement.sql, statement.values || []);
        results.push({ success: true, meta: { changes: Number(result.rowCount ?? 0) }, results: result.rows || [] });
      }
      // Callers may enforce domain invariants while the transaction is still
      // open. A failed stock guard therefore rolls back the entire order.
      if (typeof validateResults === "function") await validateResults(results);
      await this.client.query("COMMIT");
      return results;
    } catch (error) {
      try {
        await this.client.query("ROLLBACK");
      } catch (rollbackError) {
        throw new AggregateError(
          [error, rollbackError],
          "Neon transaction failed and rollback also failed",
          { cause: error },
        );
      }
      throw error;
    }
  }
}

export { toPostgresSql };
