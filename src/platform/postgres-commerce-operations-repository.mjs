import {
  normalizeBundleComponents,
  calculateBundleStockLimit,
  transitionAfterSalesCase,
  normalizeAfterSalesSettlement,
} from "../domain/commerce-operations.mjs";

const rows = result => Array.isArray(result?.results) ? result.results : [];
const statement = (db, sql, values = []) => {
  const query = db.prepare(sql);
  return values.length ? query.bind(...values) : query;
};
const safeText = (value, label, min, max) => {
  const text = String(value ?? "").trim().replace(/\s+/gu, " ");
  if (text.length < min || text.length > max) throw new TypeError(label + " debe contener entre " + min + " y " + max + " caracteres");
  return text;
};
const toIso = value => {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("La fecha del registro no es válida");
  return date.toISOString();
};
export class CommerceOperationsConflictError extends Error {
  constructor(message = "El caso posventa cambió mientras se procesaba. Actualizá la lista e intentá nuevamente.") {
    super(message);
    this.name = "CommerceOperationsConflictError";
  }
}
const CASE_STATUSES = new Set(["requested","under_review","approved","rejected","received","resolved","closed"]);
const CASE_TYPES = new Set(["return","exchange","refund"]);

export class PostgresCommerceOperationsRepository {
  constructor(db, { clock = () => new Date(), idFactory = () => globalThis.crypto.randomUUID() } = {}) {
    if (!db || typeof db.prepare !== "function" || typeof db.batch !== "function") {
      throw new TypeError("Se requiere un adaptador PostgreSQL transaccional");
    }
    this.db = db;
    this.clock = clock;
    this.idFactory = idFactory;
  }
  async all(sql, values = []) {
    const result = await statement(this.db, sql, values).all();
    if (result?.success === false) throw new Error("No se pudo consultar operaciones comerciales");
    return rows(result);
  }
  async first(sql, values = []) {
    const result = await statement(this.db, sql, values).first();
    return result ?? null;
  }
  async run(sql, values = []) {
    const result = await statement(this.db, sql, values).run();
    if (result?.success === false) throw new Error("No se pudo guardar la operación comercial");
    return result;
  }

  async listBundles() {
    const bundles = await this.all(
      "SELECT b.id,b.bundle_product_id,b.is_active,b.created_at,b.updated_at,p.name AS bundle_name,p.slug AS bundle_slug,p.status AS product_status " +
      "FROM product_bundles b JOIN products p ON p.id=b.bundle_product_id ORDER BY p.name,b.created_at DESC"
    );
    const result = [];
    for (const bundle of bundles) {
      const components = await this.all(
        "SELECT c.component_product_id AS product_id,c.quantity,c.sort_order,p.name,p.status,p.stock_quantity, " +
        "COALESCE((SELECT SUM(ri.quantity) FROM inventory_reservation_items ri " +
        "JOIN inventory_reservations r ON r.id=ri.reservation_id " +
        "WHERE ri.product_id=p.id AND r.status='active'),0) AS reserved_quantity " +
        "FROM product_bundle_components c JOIN products p ON p.id=c.component_product_id " +
        "WHERE c.bundle_id=? ORDER BY c.sort_order,p.name",
        [bundle.id]
      );
      const normalized = components.map(item => ({
        productId: String(item.product_id),
        quantity: Number(item.quantity),
      }));
      const stockByProduct = Object.fromEntries(components.map(item => [
        String(item.product_id),
        Math.max(0, Number(item.stock_quantity ?? 0) - Number(item.reserved_quantity ?? 0)),
      ]));
      result.push({
        id: String(bundle.id),
        bundleProductId: String(bundle.bundle_product_id),
        name: String(bundle.bundle_name),
        slug: String(bundle.bundle_slug),
        isActive: Boolean(bundle.is_active),
        productStatus: String(bundle.product_status),
        components: components.map(item => ({
          productId: String(item.product_id),
          name: String(item.name),
          quantity: Number(item.quantity),
          stockQuantity: Number(item.stock_quantity),
          reservedQuantity: Number(item.reserved_quantity ?? 0),
          availableQuantity: Math.max(0, Number(item.stock_quantity ?? 0) - Number(item.reserved_quantity ?? 0)),
          status: String(item.status),
        })),
        availableBundles: calculateBundleStockLimit(normalized, stockByProduct),
        createdAt: toIso(bundle.created_at),
        updatedAt: toIso(bundle.updated_at),
      });
    }
    return result;
  }

  async saveBundle(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Los datos del combo no son válidos");
    const bundleProductId = String(input.bundleProductId ?? "").trim();
    if (!/^[A-Za-z0-9._:-]{1,128}$/u.test(bundleProductId)) throw new TypeError("El producto del combo no es válido");
    const components = normalizeBundleComponents(input.components, bundleProductId);
    const parent = await this.first("SELECT id,status FROM products WHERE id=?", [bundleProductId]);
    if (!parent) throw new TypeError("El producto principal del combo no existe");
    const ids = components.map(item => item.productId);
    const placeholders = ids.map(() => "?").join(",");
    const componentProducts = await this.all(
      "SELECT id,status,stock_quantity FROM products WHERE id IN (" + placeholders + ")",
      ids
    );
    if (componentProducts.length !== ids.length) throw new TypeError("Uno o más productos del combo no existen");
    if (componentProducts.some(item => item.status !== "published")) {
      throw new TypeError("Todos los componentes del combo deben estar publicados");
    }
    const existing = await this.first("SELECT id FROM product_bundles WHERE bundle_product_id=?", [bundleProductId]);
    const id = String(existing?.id ?? input.id ?? this.idFactory());
    if (!/^[A-Za-z0-9._:-]{1,128}$/u.test(id)) throw new TypeError("El identificador del combo no es válido");
    const now = toIso(this.clock());
    const statements = [
      statement(this.db,
        "INSERT INTO product_bundles(id,bundle_product_id,is_active,created_at,updated_at) VALUES(?,?,?,?,?) " +
        "ON CONFLICT(id) DO UPDATE SET bundle_product_id=EXCLUDED.bundle_product_id,is_active=EXCLUDED.is_active,updated_at=EXCLUDED.updated_at",
        [id, bundleProductId, input.isActive === false ? false : true, now, now]),
      statement(this.db, "DELETE FROM product_bundle_components WHERE bundle_id=?", [id]),
      ...components.map((item, index) => statement(this.db,
        "INSERT INTO product_bundle_components(bundle_id,component_product_id,quantity,sort_order) VALUES(?,?,?,?)",
        [id, item.productId, item.quantity, index])),
    ];
    await this.db.batch(statements);
    const saved = (await this.listBundles()).find(item => item.id === id);
    if (!saved) throw new Error("El combo se guardó pero no pudo recuperarse");
    return saved;
  }

  async setBundleActive(bundleId, isActive) {
    if (typeof isActive !== "boolean") throw new TypeError("El estado activo debe ser verdadero o falso");
    const now = toIso(this.clock());
    const result = await this.run("UPDATE product_bundles SET is_active=?,updated_at=? WHERE id=?", [isActive, now, bundleId]);
    if (!Number(result?.meta?.changes ?? 0)) {
      const current = await this.first("SELECT id FROM product_bundles WHERE id=?", [bundleId]);
      if (!current) return null;
    }
    return (await this.listBundles()).find(item => item.id === bundleId) ?? null;
  }

  async listAfterSalesCases({ status = null, limit = 100 } = {}) {
    const maximum = Number(limit);
    if (!Number.isSafeInteger(maximum) || maximum < 1 || maximum > 200) throw new TypeError("El límite debe estar entre 1 y 200");
    if (status && !CASE_STATUSES.has(status)) throw new TypeError("El estado posventa no es válido");
    const cases = await this.all(
      "SELECT c.*,cu.full_name AS customer_name,po.currency_code AS public_currency,so.currency_code AS sales_currency " +
      "FROM after_sales_cases c LEFT JOIN customers cu ON cu.id=c.customer_id " +
      "LEFT JOIN public_orders po ON po.id=c.public_order_id LEFT JOIN sales_orders so ON so.id=c.sales_order_id " +
      (status ? "WHERE c.status=? " : "") +
      "ORDER BY c.requested_at DESC LIMIT ?",
      status ? [status, maximum] : [maximum]
    );
    const result = [];
    for (const item of cases) {
      const [items, settlements, events] = await Promise.all([
        this.all("SELECT id,product_id,product_name_snapshot,quantity,condition_note FROM after_sales_case_items WHERE case_id=? ORDER BY id", [item.id]),
        this.all("SELECT id,settlement_type,currency_code,amount_minor,reference,recorded_by,created_at FROM after_sales_settlements WHERE case_id=? ORDER BY created_at,id", [item.id]),
        this.all("SELECT id,from_status,to_status,actor_id,note,created_at FROM after_sales_case_events WHERE case_id=? ORDER BY created_at,id", [item.id]),
      ]);
      result.push({
        id: String(item.id),
        caseNumber: String(item.case_number),
        caseType: String(item.case_type),
        status: String(item.status),
        customerId: item.customer_id == null ? null : String(item.customer_id),
        customerName: String(item.customer_name ?? ""),
        publicOrderId: item.public_order_id == null ? null : String(item.public_order_id),
        salesOrderId: item.sales_order_id == null ? null : String(item.sales_order_id),
        currencyCode: String(item.public_currency ?? item.sales_currency ?? ""),
        reason: String(item.reason),
        adminNote: String(item.admin_note ?? ""),
        requestedAt: toIso(item.requested_at),
        updatedAt: toIso(item.updated_at),
        items: items.map(row => ({
          id: String(row.id),
          productId: row.product_id == null ? null : String(row.product_id),
          productName: String(row.product_name_snapshot),
          quantity: Number(row.quantity),
          conditionNote: String(row.condition_note ?? ""),
        })),
        settlements: settlements.map(row => ({
          id: String(row.id),
          settlementType: String(row.settlement_type),
          currencyCode: String(row.currency_code),
          amountMinor: Number(row.amount_minor),
          reference: String(row.reference ?? ""),
          recordedBy: row.recorded_by == null ? null : String(row.recorded_by),
          createdAt: toIso(row.created_at),
        })),
        events: events.map(row => ({
          id: String(row.id),
          fromStatus: row.from_status == null ? null : String(row.from_status),
          toStatus: String(row.to_status),
          actorId: row.actor_id == null ? null : String(row.actor_id),
          note: String(row.note ?? ""),
          createdAt: toIso(row.created_at),
        })),
      });
    }
    return result;
  }

  async createAfterSalesCase(input, { actorId = null } = {}) {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Los datos de la solicitud posventa no son válidos");
    const caseType = String(input.caseType ?? "");
    if (!CASE_TYPES.has(caseType)) throw new TypeError("El tipo de caso debe ser devolución, cambio o reembolso");
    const publicOrderId = input.publicOrderId == null || input.publicOrderId === "" ? null : String(input.publicOrderId);
    const salesOrderId = input.salesOrderId == null || input.salesOrderId === "" ? null : String(input.salesOrderId);
    if (Number(Boolean(publicOrderId)) + Number(Boolean(salesOrderId)) !== 1) {
      throw new TypeError("El caso debe pertenecer a un único pedido público o venta registrada");
    }
    const reason = safeText(input.reason, "El motivo", 3, 1000);
    // Customer ownership is derived from the linked order snapshot, never from
    // an arbitrary customer id supplied by the Admin form.
    let customerId = null;
    let currencyCode = "";
    let purchasedItems;
    if (publicOrderId) {
      const order = await this.first("SELECT id,status,currency_code,customer_phone,customer_email FROM public_orders WHERE id=?", [publicOrderId]);
      if (!order) throw new TypeError("El pedido público no existe");
      if (!["delivered","completed"].includes(String(order.status))) throw new TypeError("Solo se aceptan devoluciones de pedidos entregados o completados");
      if (!customerId && (order.customer_phone || order.customer_email)) {
        const customer = await this.first(
          "SELECT id FROM customers WHERE is_active=1 AND ((?<>'' AND phone=?) OR (?<>'' AND lower(email)=lower(?))) ORDER BY created_at,id LIMIT 1",
          [String(order.customer_phone ?? ""),String(order.customer_phone ?? ""),String(order.customer_email ?? ""),String(order.customer_email ?? "")]
        );
        customerId = customer?.id == null ? null : String(customer.id);
      }
      currencyCode = String(order.currency_code);
      purchasedItems = await this.all(
        "SELECT product_id,product_name_snapshot AS product_name,quantity FROM public_order_items WHERE order_id=? ORDER BY id",
        [publicOrderId]
      );
    } else {
      const order = await this.first("SELECT id,customer_id,currency_code FROM sales_orders WHERE id=?", [salesOrderId]);
      if (!order) throw new TypeError("La venta registrada no existe");
      customerId = order.customer_id == null ? null : String(order.customer_id);
      currencyCode = String(order.currency_code);
      purchasedItems = await this.all(
        "SELECT product_id,product_name,quantity FROM sales_order_items WHERE order_id=? ORDER BY id",
        [salesOrderId]
      );
    }
    if (!purchasedItems.length) throw new TypeError("El pedido no contiene artículos disponibles para gestionar");
    const requested = Array.isArray(input.items) && input.items.length
      ? input.items
      : purchasedItems.map(item => ({ productId: item.product_id, quantity: item.quantity, conditionNote: "" }));
    if (requested.length > purchasedItems.length) throw new TypeError("El caso contiene artículos que no pertenecen al pedido");
    const allowed = new Map(purchasedItems.map(item => [String(item.product_id ?? ""), item]));
    const requestedProductIds = requested.map(item => String(item?.productId ?? ""));
    if (new Set(requestedProductIds).size !== requestedProductIds.length) {
      throw new TypeError("Cada artículo del caso posventa debe aparecer una sola vez");
    }
    const selected = requested.map(item => {
      const productId = String(item?.productId ?? "");
      const purchased = allowed.get(productId);
      if (!purchased) throw new TypeError("Un artículo del caso no pertenece al pedido");
      const quantity = Number(item.quantity);
      if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > Number(purchased.quantity)) {
        throw new TypeError("La cantidad del caso supera la cantidad comprada");
      }
      return {
        productId: purchased.product_id == null ? null : String(purchased.product_id),
        productName: safeText(purchased.product_name, "El nombre del artículo", 1, 180),
        quantity,
        conditionNote: String(item.conditionNote ?? "").trim().slice(0, 500),
      };
    });
    const now = toIso(this.clock());
    const id = String(this.idFactory());
    const caseNumber = "JB-POST-" + now.slice(0,10).replace(/-/gu,"") + "-" + id.replace(/[^A-Za-z0-9]/gu,"").slice(0,6).toUpperCase();
    const statements = [
      statement(this.db,
        "INSERT INTO after_sales_cases(id,case_number,case_type,status,customer_id,public_order_id,sales_order_id,reason,admin_note,requested_at,updated_at) " +
        "VALUES(?,?,?,'requested',?,?,?,?,?,?,?)",
        [id,caseNumber,caseType,customerId,publicOrderId,salesOrderId,reason,String(input.adminNote ?? "").trim().slice(0,1000),now,now]),
      statement(this.db,
        "INSERT INTO after_sales_case_events(id,case_id,from_status,to_status,actor_id,note,created_at) VALUES(?,?,NULL,'requested',?,?,?)",
        [String(this.idFactory()),id,actorId,reason,now]),
      ...selected.map(item => statement(this.db,
        "INSERT INTO after_sales_case_items(id,case_id,product_id,product_name_snapshot,quantity,condition_note) VALUES(?,?,?,?,?,?)",
        [String(this.idFactory()),id,item.productId,item.productName,item.quantity,item.conditionNote])),
    ];
    await this.db.batch(statements);
    const saved = (await this.listAfterSalesCases({ limit: 200 })).find(item => item.id === id);
    if (!saved) throw new Error("El caso se guardó pero no pudo recuperarse");
    return { ...saved, currencyCode, createdBy: actorId };
  }

  async transitionAfterSalesCase(caseId, input, { actorId = null } = {}) {
    const current = await this.first("SELECT * FROM after_sales_cases WHERE id=?", [caseId]);
    if (!current) return null;
    const next = transitionAfterSalesCase(
      { id: String(current.id), status: String(current.status), adminNote: String(current.admin_note ?? "") },
      { status: input.status, note: input.adminNote ?? "" }
    );
    let settlement = null;
    if (input.settlement != null) {
      settlement = normalizeAfterSalesSettlement({ ...input.settlement, caseId });
      const order = current.public_order_id
        ? await this.first("SELECT currency_code FROM public_orders WHERE id=?", [current.public_order_id])
        : await this.first("SELECT currency_code FROM sales_orders WHERE id=?", [current.sales_order_id]);
      const paid = current.public_order_id
        ? await this.first("SELECT COALESCE(SUM(amount_minor),0) AS total FROM public_order_payments WHERE order_id=? AND status='received'", [current.public_order_id])
        : await this.first("SELECT COALESCE(SUM(amount_minor),0) AS total FROM sales_order_payments WHERE order_id=?", [current.sales_order_id]);
      if (!order) throw new TypeError("No se encontró el pedido asociado al caso");
      if (String(order.currency_code) !== settlement.currencyCode) throw new TypeError("La liquidación debe conservar la moneda original del pedido");
      const priorSettlements = await this.first(
        "SELECT COALESCE(SUM(amount_minor),0) AS total FROM after_sales_settlements WHERE case_id=?",
        [caseId]
      );
      const alreadySettled = Number(priorSettlements?.total ?? 0);
      if (alreadySettled + settlement.amountMinor > Number(paid?.total ?? 0)) {
        throw new TypeError("La liquidación acumulada supera el importe efectivamente recibido del pedido");
      }
      if (!["resolved","closed"].includes(next.status)) throw new TypeError("La liquidación solo puede registrarse al resolver o cerrar el caso");
    }
    const now = toIso(this.clock());
    const statements = [
      statement(this.db,
        "UPDATE after_sales_cases SET status=?,admin_note=?,updated_at=? WHERE id=? AND status=?",
        [next.status,next.adminNote,now,caseId,current.status]),
      statement(this.db,
        "INSERT INTO after_sales_case_events(id,case_id,from_status,to_status,actor_id,note,created_at) VALUES(?,?,?,?,?,?,?)",
        [String(this.idFactory()),caseId,current.status,next.status,actorId,next.adminNote,now]),
    ];
    if (settlement) {
      statements.push(statement(this.db,
        "INSERT INTO after_sales_settlements(id,case_id,settlement_type,currency_code,amount_minor,reference,recorded_by,created_at) VALUES(?,?,?,?,?,?,?,?)",
        [String(this.idFactory()),caseId,settlement.settlementType,settlement.currencyCode,settlement.amountMinor,settlement.reference,actorId,now]));
    }
    await this.db.batch(statements, {
      validateResults(results) {
        if (Number(results?.[0]?.meta?.changes ?? 0) !== 1) {
          throw new CommerceOperationsConflictError();
        }
      },
    });
    const saved = (await this.listAfterSalesCases({ limit: 200 })).find(item => item.id === caseId);
    return saved ?? null;
  }
}
