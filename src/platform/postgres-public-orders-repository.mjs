import { PostgresCatalogRepository } from "./postgres-catalog-repository.mjs";
import { PublicOrderConflictError } from "../application/public-orders-application.mjs";

export class PostgresPublicOrdersRepository {
  constructor(database, { catalogRepository = null } = {}) {
    if (!database || typeof database.prepare !== "function" || typeof database.batch !== "function") {
      throw new TypeError("A PostgreSQL database adapter is required");
    }
    this.db = database;
    this.catalogRepository = catalogRepository ?? new PostgresCatalogRepository(database);
  }

  async queryAll(sql, values = []) {
    const statement = this.db.prepare(sql);
    const result = await (values.length ? statement.bind(...values) : statement).all();
    if (result?.success === false) throw new Error("PostgreSQL query failed");
    return Array.isArray(result?.results) ? result.results : [];
  }

  async queryFirst(sql, values = []) {
    const statement = this.db.prepare(sql);
    return (values.length ? statement.bind(...values) : statement).first();
  }

  async listProducts() {
    return this.catalogRepository.listProducts();
  }

  async listEnabledCurrencies() {
    return this.catalogRepository.listEnabledCurrencies();
  }

  async createPublicOrder(order, initialEvent) {
    const statements = [this.db.prepare(
      "INSERT INTO public_orders (id, access_token_hash, status, customer_name, customer_phone, customer_email, fulfillment_method, delivery_address, delivery_notes, currency_code, subtotal_minor, delivery_fee_minor, total_minor, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(
      order.id, order.accessTokenHash, order.status, order.customer.fullName,
      order.customer.phone, order.customer.email, order.fulfillment.method,
      order.fulfillment.address, order.fulfillment.notes, order.currency,
      order.subtotalMinor, order.deliveryFeeMinor, order.totalMinor, order.createdAt, order.updatedAt
    )];

    for (const item of order.items) {
      statements.push(this.db.prepare(
        "INSERT INTO public_order_items (id, order_id, product_id, product_name, sku, category_name, template_id, product_type, quantity, currency_code, unit_price_minor, line_total_minor, inventory_policy, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).bind(
        item.id, order.id, item.productId, item.productName, item.sku,
        item.categoryName, item.templateId, item.productType, item.quantity,
        item.currency, item.unitPriceMinor, item.lineTotalMinor, item.inventoryPolicy, item.createdAt
      ));
    }

    statements.push(this.db.prepare(
      "INSERT INTO public_order_events (id, order_id, event_type, from_status, to_status, actor_type, actor_id, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(
      initialEvent.id, order.id, initialEvent.eventType, initialEvent.fromStatus,
      initialEvent.toStatus, initialEvent.actorType, initialEvent.actorId,
      JSON.stringify(initialEvent.metadata), initialEvent.createdAt
    ));

    await this.db.batch(statements);
    return { id: order.id, status: order.status, createdAt: order.createdAt };
  }

  async findPublicOrderByAccessToken(orderId, accessTokenHash) {
    const row = await this.queryFirst(
      "SELECT id, status, currency_code, subtotal_minor, delivery_fee_minor, total_minor, fulfillment_method, created_at, updated_at FROM public_orders WHERE id = ? AND access_token_hash = ? LIMIT 1",
      [orderId, accessTokenHash]
    );
    if (!row) return null;
    const itemRows = await this.queryAll(
      "SELECT product_name, quantity, unit_price_minor, line_total_minor FROM public_order_items WHERE order_id = ? ORDER BY created_at ASC, id ASC",
      [orderId]
    );
    return {
      id: String(row.id),
      status: String(row.status),
      currency: String(row.currency_code),
      subtotalMinor: Number(row.subtotal_minor),
      deliveryFeeMinor: row.delivery_fee_minor == null ? null : Number(row.delivery_fee_minor),
      totalMinor: row.total_minor == null ? null : Number(row.total_minor),
      fulfillmentMethod: String(row.fulfillment_method),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      items: itemRows.map(item => ({
        productName: String(item.product_name),
        quantity: Number(item.quantity),
        unitPriceMinor: Number(item.unit_price_minor),
        lineTotalMinor: Number(item.line_total_minor)
      }))
    };
  }

  async transitionPublicOrder({ orderId, expectedStatus, nextStatus, updatedAt, event }) {
    const statements = [
      this.db.prepare(
        "UPDATE public_orders SET status = ?, updated_at = ? WHERE id = ? AND status = ? RETURNING id"
      ).bind(nextStatus, updatedAt, orderId, expectedStatus),
      this.db.prepare(
        "INSERT INTO public_order_events (id, order_id, event_type, from_status, to_status, actor_type, actor_id, metadata_json, created_at) SELECT ?, id, ?, ?, ?, ?, ?, ?, ? FROM public_orders WHERE id = ? AND status = ? RETURNING id"
      ).bind(
        event.id, event.eventType, event.fromStatus, event.toStatus,
        event.actorType, event.actorId, JSON.stringify(event.metadata), event.createdAt,
        orderId, nextStatus
      )
    ];
    await this.db.batch(statements, {
      validateResults(results) {
        if (Number(results[0]?.meta?.changes ?? 0) !== 1 ||
            Number(results[1]?.meta?.changes ?? 0) !== 1) {
          throw new PublicOrderConflictError();
        }
      }
    });
    const row = await this.queryFirst(
      "SELECT id, status, updated_at FROM public_orders WHERE id = ? LIMIT 1",
      [orderId]
    );
    return row ? { id: String(row.id), status: String(row.status), updatedAt: String(row.updated_at) } : null;
  }
}
