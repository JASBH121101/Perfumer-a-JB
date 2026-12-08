import { createPublicOrderAggregate } from "../domain/public-orders.mjs";
import {
  fingerprintPublicOrderSubmission,
  normalizePublicOrderSubmission,
} from "../domain/public-order-submission.mjs";
import { resolveCatalogAvailability } from "../../public/assets/catalog-publication.js";

export class PublicOrderConflictError extends Error {
  constructor(message = "La clave de solicitud ya se utilizó con otros datos.") {
    super(message);
    this.name = "PublicOrderConflictError";
  }
}

export class PublicOrderProductError extends Error {
  constructor(message = "Uno de los productos ya no está publicado o no tiene un precio disponible.") {
    super(message);
    this.name = "PublicOrderProductError";
  }
}

export class PublicOrderStockError extends Error {
  constructor(message = "Las existencias cambiaron. Actualizá el catálogo antes de enviar la solicitud.") {
    super(message);
    this.name = "PublicOrderStockError";
  }
}

function asRows(result) {
  return Array.isArray(result?.results) ? result.results : [];
}

function createStatement(database, sql, values = []) {
  const statement = database.prepare(sql);
  return values.length ? statement.bind(...values) : statement;
}

function safeTimestamp(value) {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Public order timestamp is invalid");
  return date.toISOString();
}

function parseAttributes(value) {
  if (value == null || value === "") return {};
  if (typeof value === "object" && !Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    throw new Error("Stored product attributes JSON is invalid");
  }
}

function mapProductRow(row) {
  const attributes = parseAttributes(row.attributes_json);
  const stockQuantity = Number(row.stock_quantity ?? 0);
  if (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0) {
    throw new PublicOrderProductError("El producto " + row.name + " tiene existencias no válidas.");
  }
  const amountMinor = Number(row.amount_minor);
  const minorUnit = Number(row.minor_unit ?? 2);
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0 ||
      !Number.isInteger(minorUnit) || minorUnit < 0 || minorUnit > 3) {
    throw new PublicOrderProductError("El producto " + row.name + " no tiene un precio válido para esa moneda.");
  }
  return {
    id: String(row.id),
    sku: row.sku == null ? null : String(row.sku),
    name: String(row.name),
    slug: String(row.slug),
    status: String(row.status),
    categoryId: row.catalog_category_id == null ? null : String(row.catalog_category_id),
    categoryActive: row.category_is_active === true || row.category_is_active === 1,
    productType: String(row.product_type ?? ""),
    stockQuantity,
    attributes,
    availability: resolveCatalogAvailability({ attributes, stockQuantity }),
    currencyCode: String(row.currency_code).toUpperCase(),
    unitPriceMinor: amountMinor,
    minorUnit,
  };
}

function makeReference(orderId, createdAt) {
  const datePart = createdAt.slice(0, 10).replace(/-/gu, "");
  const idPart = String(orderId).replace(/[^a-z0-9]/giu, "").slice(0, 10).toUpperCase().padEnd(10, "0");
  return "JB-" + datePart + "-" + idPart;
}

export class PostgresPublicOrderRepository {
  constructor(database, {
    clock = () => new Date(),
    idFactory = () => globalThis.crypto.randomUUID(),
  } = {}) {
    if (!database || typeof database.prepare !== "function" || typeof database.batch !== "function") {
      throw new TypeError("A transactional PostgreSQL database adapter is required");
    }
    if (typeof idFactory !== "function") throw new TypeError("An order ID factory is required");
    this.db = database;
    this.clock = clock;
    this.idFactory = idFactory;
  }

  now() {
    return safeTimestamp(this.clock());
  }

  async queryAll(sql, values = []) {
    const result = await createStatement(this.db, sql, values).all();
    if (result?.success === false) throw new Error("Public order query failed");
    return asRows(result);
  }

  async queryFirst(sql, values = []) {
    const result = await createStatement(this.db, sql, values).first();
    return result ?? null;
  }

  async getProductSnapshots(productIds, currencyCode) {
    if (!Array.isArray(productIds) || productIds.length < 1) return [];
    const placeholders = productIds.map(() => "?").join(", ");
    const sql = [
      "SELECT p.id, p.sku, p.name, p.slug, p.status, p.product_type,",
      "p.catalog_category_id, p.stock_quantity, p.attributes_json,",
      "CASE WHEN p.catalog_category_id IS NULL THEN 1 ELSE COALESCE(category.is_active, 0) END AS category_is_active,",
      "pp.currency_code, pp.amount_minor, currency.minor_unit",
      "FROM products p",
      "LEFT JOIN catalog_categories category ON category.id = p.catalog_category_id",
      "INNER JOIN product_prices pp ON pp.product_id = p.id AND pp.currency_code = ?",
      "INNER JOIN currencies currency ON currency.code = pp.currency_code AND currency.is_enabled = 1",
      "WHERE p.id IN (" + placeholders + ")",
      "AND p.status IN ('active', 'published')",
      "AND (p.catalog_category_id IS NULL OR category.is_active = 1)",
      "ORDER BY p.id ASC",
    ].join(" ");
    const rows = await this.queryAll(sql, [currencyCode, ...productIds]);
    return rows.map(mapProductRow);
  }

  async getPublicOrder(orderId) {
    const id = String(orderId ?? "").trim();
    if (!id || id.length > 128) throw new TypeError("Public order id is invalid");
    const row = await this.queryFirst(
      "SELECT id, public_reference, status, currency_code, subtotal_minor, total_minor, created_at, updated_at FROM public_orders WHERE id = ?",
      [id],
    );
    if (!row) return null;
    const items = await this.queryAll(
      "SELECT i.id, i.product_id, i.product_name_snapshot, i.product_slug_snapshot, i.sku_snapshot, " +
      "i.availability_snapshot, i.quantity, i.currency_code, i.unit_price_minor, i.line_total_minor, c.minor_unit " +
      "FROM public_order_items i INNER JOIN currencies c ON c.code = i.currency_code " +
      "WHERE i.order_id = ? ORDER BY i.created_at ASC, i.id ASC",
      [id],
    );
    return {
      id: String(row.id),
      reference: String(row.public_reference),
      status: String(row.status),
      currencyCode: String(row.currency_code),
      subtotalMinor: Number(row.subtotal_minor),
      totalMinor: Number(row.total_minor),
      createdAt: safeTimestamp(row.created_at),
      updatedAt: safeTimestamp(row.updated_at),
      items: items.map(item => ({
        id: String(item.id),
        productId: item.product_id == null ? null : String(item.product_id),
        productName: String(item.product_name_snapshot),
        slug: String(item.product_slug_snapshot ?? ""),
        sku: item.sku_snapshot == null ? null : String(item.sku_snapshot),
        availability: String(item.availability_snapshot),
        quantity: Number(item.quantity),
        currencyCode: String(item.currency_code),
        minorUnit: Number(item.minor_unit ?? 2),
        unitPriceMinor: Number(item.unit_price_minor),
        lineTotalMinor: Number(item.line_total_minor),
      })),
    };
  }

  async getByIdempotencyKey(key) {
    const row = await this.queryFirst("SELECT id FROM public_orders WHERE idempotency_key = ?", [key]);
    return row ? this.getPublicOrder(row.id) : null;
  }

  async createFromPublicRequest(rawInput) {
    const input = normalizePublicOrderSubmission(rawInput);
    const fingerprint = await fingerprintPublicOrderSubmission(input);
    const existing = await this.queryFirst(
      "SELECT id, request_fingerprint FROM public_orders WHERE idempotency_key = ?",
      [input.idempotencyKey],
    );
    if (existing) {
      if (existing.request_fingerprint !== fingerprint) throw new PublicOrderConflictError();
      return { order: await this.getPublicOrder(existing.id), created: false };
    }

    const productIds = input.items.map(item => item.productId);
    const products = await this.getProductSnapshots(productIds, input.currencyCode);
    if (products.length !== productIds.length) {
      throw new PublicOrderProductError("Uno o más productos ya no están publicados, no tienen categoría activa o no tienen precio en " + input.currencyCode + ".");
    }
    const productMap = new Map(products.map(product => [product.id, product]));
    const aggregateItems = input.items.map(item => {
      const product = productMap.get(item.productId);
      if (!product) throw new PublicOrderProductError();
      if (product.availability === "out_of_stock" || product.availability === "unknown") {
        throw new PublicOrderProductError("El producto " + product.name + " no admite solicitudes en este momento.");
      }
      if (product.availability === "available" && product.stockQuantity < item.quantity) {
        throw new PublicOrderStockError("No quedan suficientes existencias de " + product.name + ".");
      }
      return {
        productId: product.id,
        productName: product.name,
        categoryId: product.categoryId,
        sku: product.sku,
        quantity: item.quantity,
        unitPriceMinor: product.unitPriceMinor,
      };
    });

    const aggregate = createPublicOrderAggregate({
      idempotencyKey: input.idempotencyKey,
      currencyCode: input.currencyCode,
      items: aggregateItems,
    }, { idFactory: this.idFactory, clock: this.clock });
    const now = aggregate.createdAt;
    const reference = makeReference(aggregate.id, now);
    const customer = input.customer;
    const productIdsSorted = [...productIds].sort();
    const lockPlaceholders = productIdsSorted.map(() => "?").join(", ");
    const lockSql = [
      "SELECT p.id, p.sku, p.name, p.slug, p.status, p.product_type,",
      "p.catalog_category_id, p.stock_quantity, p.attributes_json,",
      "CASE WHEN p.catalog_category_id IS NULL THEN 1 ELSE COALESCE(category.is_active, 0) END AS category_is_active,",
      "pp.currency_code, pp.amount_minor, currency.minor_unit",
      "FROM products p",
      "LEFT JOIN catalog_categories category ON category.id = p.catalog_category_id",
      "INNER JOIN product_prices pp ON pp.product_id = p.id AND pp.currency_code = ?",
      "INNER JOIN currencies currency ON currency.code = pp.currency_code AND currency.is_enabled = 1",
      "WHERE p.id IN (" + lockPlaceholders + ")",
      "AND p.status IN ('active', 'published')",
      "AND (p.catalog_category_id IS NULL OR category.is_active = 1)",
      "ORDER BY p.id ASC FOR UPDATE OF p",
    ].join(" ");
    const statements = [
      createStatement(this.db,
        "SELECT id, request_fingerprint FROM public_orders WHERE idempotency_key = ? FOR UPDATE",
        [input.idempotencyKey]),
      createStatement(this.db, lockSql, [input.currencyCode, ...productIdsSorted]),
      createStatement(this.db,
        "INSERT INTO public_orders " +
        "(id, idempotency_key, request_fingerprint, public_reference, status, currency_code, subtotal_minor, total_minor, " +
        "customer_name, customer_phone, customer_email, customer_note, source_channel, customer_privacy_consent_at, " +
        "customer_privacy_notice_version, created_at, updated_at) " +
        "VALUES (?, ?, ?, ?, 'received', ?, ?, ?, ?, ?, ?, ?, 'whatsapp', ?, ?, ?, ?) " +
        "ON CONFLICT (idempotency_key) DO NOTHING RETURNING id",
        [
          aggregate.id, input.idempotencyKey, fingerprint, reference, aggregate.currencyCode,
          aggregate.subtotalMinor, aggregate.totalMinor, customer.name, customer.phone,
          customer.email, customer.note, now, input.privacyNoticeVersion, now, now,
        ]),
      ...aggregate.items.map(item => {
        const product = productMap.get(item.productId);
        return createStatement(this.db,
          "INSERT INTO public_order_items " +
          "(id, order_id, product_id, product_name_snapshot, product_slug_snapshot, category_id_snapshot, " +
          "sku_snapshot, availability_snapshot, quantity, currency_code, unit_price_minor, line_total_minor, created_at) " +
          "SELECT ?, o.id, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? FROM public_orders o " +
          "WHERE o.id = ? AND o.request_fingerprint = ? AND NOT EXISTS (SELECT 1 FROM public_order_events existing_event WHERE existing_event.order_id = o.id AND existing_event.sequence = 1) RETURNING id",
          [
            item.id, item.productId, item.productName, product.slug, item.categoryId, item.sku,
            product.availability, item.quantity, item.currencyCode, item.unitPriceMinor,
            item.lineTotalMinor, now, aggregate.id, fingerprint,
          ]);
      }),
      createStatement(this.db,
        "INSERT INTO public_order_events " +
        "(id, order_id, sequence, from_status, to_status, actor_type, actor_id, reason, metadata_json, created_at) " +
        "SELECT ?, o.id, 1, NULL, 'received', 'system', NULL, 'Public order request received', " +
        "jsonb_build_object('source', 'whatsapp'), ? FROM public_orders o " +
        "WHERE o.id = ? AND o.request_fingerprint = ? " +
        "ON CONFLICT (order_id, sequence) DO NOTHING RETURNING id",
        [aggregate.events[0].id, now, aggregate.id, fingerprint]),
    ];

    let created = false;
    await this.db.batch(statements, {
      validateResults: results => {
        const lockedExisting = asRows(results[0])[0];
        if (lockedExisting) {
          if (lockedExisting.request_fingerprint !== fingerprint) throw new PublicOrderConflictError();
          return;
        }
        const insertedOrder = asRows(results[2])[0];
        if (!insertedOrder) return;
        created = true;

        const lockedRows = asRows(results[1]).map(mapProductRow);
        if (lockedRows.length !== productIdsSorted.length) {
          throw new PublicOrderProductError("Uno o más productos dejaron de estar publicados o disponibles durante el envío.");
        }
        const lockedMap = new Map(lockedRows.map(product => [product.id, product]));
        for (const item of input.items) {
          const before = productMap.get(item.productId);
          const locked = lockedMap.get(item.productId);
          if (!locked || !before ||
              locked.name !== before.name ||
              locked.slug !== before.slug ||
              locked.sku !== before.sku ||
              locked.status !== before.status ||
              locked.stockQuantity !== before.stockQuantity ||
              locked.unitPriceMinor !== before.unitPriceMinor ||
              locked.minorUnit !== before.minorUnit ||
              locked.availability !== before.availability ||
              locked.categoryId !== before.categoryId) {
            throw new PublicOrderConflictError("El catálogo cambió durante el envío. Actualizá el carrito y volvé a intentar.");
          }
          if (locked.availability === "out_of_stock" || locked.availability === "unknown" ||
              (locked.availability === "available" && locked.stockQuantity < item.quantity)) {
            throw new PublicOrderStockError("La disponibilidad de " + locked.name + " cambió durante el envío.");
          }
        }

        const insertedItemCount = results.slice(3, 3 + aggregate.items.length)
          .reduce((sum, result) => sum + asRows(result).length, 0);
        if (insertedItemCount !== aggregate.items.length || asRows(results.at(-1)).length !== 1) {
          throw new Error("The public order was not persisted completely");
        }
      },
    });

    const saved = await this.getByIdempotencyKey(input.idempotencyKey);
    if (!saved) throw new Error("The public order could not be retrieved after persistence");
    const savedFingerprint = await this.queryFirst(
      "SELECT request_fingerprint FROM public_orders WHERE id = ?",
      [saved.id],
    );
    if (savedFingerprint?.request_fingerprint !== fingerprint) throw new PublicOrderConflictError();
    return { order: saved, created };
  }
}
