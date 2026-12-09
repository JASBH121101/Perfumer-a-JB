import {
  calculateBundleStockLimit,
  normalizeAfterSalesSettlement,
  normalizeBundleComponents,
  transitionAfterSalesCase,
} from "../domain/commerce-operations.mjs";

const rows = result => Array.isArray(result?.results) ? result.results : [];
const statement = (db, sql, values = []) => {
  const query = db.prepare(sql);
  return values.length ? query.bind(...values) : query;
};
const iso = value => {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Fecha inválida");
  return date.toISOString();
};
const id = value => {
  const normalized = String(value ?? "").trim();
  if (!/^[A-Za-z0-9._:-]{1,128}$/u.test(normalized)) throw new TypeError("Identificador no válido");
  return normalized;
};
const text = (value, label, min, max) => {
  const normalized = String(value ?? "").trim().replace(/\s+/gu, " ");
  if (normalized.length < min || normalized.length > max) throw new TypeError(label + " no válido");
  return normalized;
};
const safeInteger = (value, label, min = 0, max = Number.MAX_SAFE_INTEGER) => {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) throw new TypeError(label + " no válido");
  return number;
};

export class PostgresCommerceOperationsRepository {
  constructor(db, { clock = () => new Date(), idFactory = () => globalThis.crypto.randomUUID() } = {}) {
    if (!db || typeof db.prepare !== "function" || typeof db.batch !== "function") {
      throw new TypeError("A transactional PostgreSQL database adapter is required");
    }
    this.db = db;
    this.clock = clock;
    this.idFactory = idFactory;
  }

  async all(sql, values = []) {
    const result = await statement(this.db, sql, values).all();
    if (result?.success === false) throw new Error("Commerce operations query failed");
    return rows(result);
  }

  async first(sql, values = []) {
    return (await statement(this.db, sql, values).first()) ?? null;
  }

  async listProducts() {
    const products = await this.all(
      "SELECT p.id,p.name,p.sku,p.status,p.stock_quantity,COALESCE(b.is_active,FALSE) AS is_bundle " +
      "FROM products p LEFT JOIN product_bundles b ON b.bundle_product_id=p.id " +
      "WHERE p.status IN ('published','active') ORDER BY p.name ASC LIMIT 500",
    );
    return products.map(product => ({
      id: String(product.id),
      name: String(product.name),
      sku: String(product.sku ?? ""),
      stockQuantity: Number(product.stock_quantity ?? 0),
      isBundle: product.is_bundle === true,
    }));
  }

  async listBundles() {
    const bundleRows = await this.all(
      "SELECT b.id,b.bundle_product_id,b.is_active,b.created_at,b.updated_at,p.name AS bundle_name,p.sku AS bundle_sku " +
      "FROM product_bundles b JOIN products p ON p.id=b.bundle_product_id ORDER BY b.updated_at DESC,b.id",
    );
    if (!bundleRows.length) return [];
    const bundleIds = bundleRows.map(bundle => String(bundle.id));
    const placeholders = bundleIds.map(() => "?").join(",");
    const components = await this.all(
      "SELECT bc.bundle_id,bc.component_product_id,bc.quantity,bc.sort_order,p.name,p.sku,p.stock_quantity," +
      "COALESCE((SELECT SUM(ri.quantity) FROM inventory_reservation_items ri JOIN inventory_reservations ar ON ar.id=ri.reservation_id " +
      "WHERE ri.product_id=p.id AND ar.status='active'),0) AS reserved_quantity " +
      "FROM product_bundle_components bc JOIN products p ON p.id=bc.component_product_id " +
      "WHERE bc.bundle_id IN (" + placeholders + ") ORDER BY bc.bundle_id,bc.sort_order,p.name",
      bundleIds,
    );
    const grouped = new Map();
    for (const component of components) {
      const key = String(component.bundle_id);
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push({
        productId: String(component.component_product_id),
        name: String(component.name),
        sku: String(component.sku ?? ""),
        quantity: Number(component.quantity),
        stockQuantity: Number(component.stock_quantity ?? 0),
        availableQuantity: Math.max(0,Number(component.stock_quantity ?? 0)-Number(component.reserved_quantity ?? 0)),
      });
    }
    return bundleRows.map(bundle => {
      const items = grouped.get(String(bundle.id)) ?? [];
      const stockLimit = items.length
        ? calculateBundleStockLimit(items.map(item => ({ productId: item.productId, quantity: item.quantity })),
          Object.fromEntries(items.map(item => [item.productId, item.availableQuantity])))
        : 0;
      return {
        id: String(bundle.id),
        bundleProductId: String(bundle.bundle_product_id),
        name: String(bundle.bundle_name),
        sku: String(bundle.bundle_sku ?? ""),
        isActive: bundle.is_active === true,
        stockLimit,
        components: items,
        updatedAt: iso(bundle.updated_at),
      };
    });
  }

  async saveBundle(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Combo no válido");
    const bundleProductId = id(input.bundleProductId);
    const components = normalizeBundleComponents(input.components, bundleProductId);
    const bundleProduct = await this.first(
      "SELECT id,status FROM products WHERE id=? LIMIT 1", [bundleProductId],
    );
    if (!bundleProduct || !["published", "active"].includes(String(bundleProduct.status))) {
      throw new TypeError("El producto que representa el combo debe estar publicado.");
    }
    const childIds = components.map(component => component.productId);
    const placeholders = childIds.map(() => "?").join(",");
    const children = await this.all(
      "SELECT p.id,p.status,EXISTS(SELECT 1 FROM product_bundles b WHERE b.bundle_product_id=p.id AND b.is_active=TRUE) AS nested " +
      "FROM products p WHERE p.id IN (" + placeholders + ")",
      childIds,
    );
    const childMap = new Map(children.map(child => [String(child.id), child]));
    if (childMap.size !== childIds.length || children.some(child => !["published", "active"].includes(String(child.status)))) {
      throw new TypeError("Todos los componentes deben existir y estar publicados.");
    }
    if (children.some(child => child.nested === true)) throw new TypeError("No se permiten combos dentro de otros combos.");
    const now = iso(this.clock());
    const existing = await this.first("SELECT id FROM product_bundles WHERE bundle_product_id=?", [bundleProductId]);
    const bundleId = String(existing?.id ?? this.idFactory());
    await this.db.batch([
      statement(this.db,
        "INSERT INTO product_bundles(id,bundle_product_id,is_active,created_at,updated_at) VALUES(?,?,TRUE,?,?) " +
        "ON CONFLICT(bundle_product_id) DO UPDATE SET is_active=TRUE,updated_at=excluded.updated_at",
        [bundleId,bundleProductId,now,now]),
      statement(this.db,"DELETE FROM product_bundle_components WHERE bundle_id=?",[bundleId]),
      ...components.map((component,index)=>statement(this.db,
        "INSERT INTO product_bundle_components(bundle_id,component_product_id,quantity,sort_order) VALUES(?,?,?,?)",
        [bundleId,component.productId,component.quantity,index])),
    ]);
    return (await this.listBundles()).find(bundle => bundle.bundleProductId === bundleProductId) ?? null;
  }

  async setBundleActive(bundleProductId, isActive) {
    const product = id(bundleProductId);
    if (typeof isActive !== "boolean") throw new TypeError("El estado del combo no es válido");
    const result = await statement(this.db,
      "UPDATE product_bundles SET is_active=?,updated_at=? WHERE bundle_product_id=? RETURNING id",
      [isActive,iso(this.clock()),product]).all();
    if (!rows(result).length) return null;
    return (await this.listBundles()).find(bundle => bundle.bundleProductId === product) ?? null;
  }

  async listAfterSalesCases({ status = "all", limit = 100 } = {}) {
    if (!["all","requested","under_review","approved","rejected","received","resolved","closed"].includes(status)) {
      throw new TypeError("Estado de posventa no válido");
    }
    const safeLimit = Math.min(200, Math.max(1, Number.isSafeInteger(Number(limit)) ? Number(limit) : 100));
    const cases = await this.all(
      "SELECT c.id,c.case_number,c.case_type,c.status,c.customer_id,c.public_order_id,c.sales_order_id,c.reason,c.admin_note,c.requested_at,c.updated_at," +
      "COALESCE(po.customer_name,cu.full_name,'') AS customer_name,COALESCE(po.customer_phone,cu.phone,'') AS customer_phone," +
      "COALESCE(po.currency_code,so.currency_code,'') AS currency_code " +
      "FROM after_sales_cases c LEFT JOIN public_orders po ON po.id=c.public_order_id " +
      "LEFT JOIN sales_orders so ON so.id=c.sales_order_id LEFT JOIN customers cu ON cu.id=c.customer_id " +
      (status === "all" ? "" : "WHERE c.status=? ") +
      "ORDER BY c.requested_at DESC,c.id DESC LIMIT ?",
      status === "all" ? [safeLimit] : [status,safeLimit],
    );
    if (!cases.length) return [];
    const caseIds = cases.map(item => String(item.id));
    const placeholders = caseIds.map(() => "?").join(",");
    const [items, settlements] = await Promise.all([
      this.all(
        "SELECT i.id,i.case_id,i.product_id,i.product_name_snapshot,i.quantity,i.condition_note " +
        "FROM after_sales_case_items i WHERE i.case_id IN (" + placeholders + ") ORDER BY i.case_id,i.id",
        caseIds,
      ),
      this.all(
        "SELECT s.id,s.case_id,s.settlement_type,s.currency_code,s.amount_minor,s.reference,s.recorded_by,s.created_at " +
        "FROM after_sales_settlements s WHERE s.case_id IN (" + placeholders + ") ORDER BY s.created_at,s.id",
        caseIds,
      ),
    ]);
    const itemMap = new Map(), settlementMap = new Map();
    for (const item of items) {
      const key = String(item.case_id);
      if (!itemMap.has(key)) itemMap.set(key, []);
      itemMap.get(key).push({
        id:String(item.id),productId:item.product_id == null ? null : String(item.product_id),
        name:String(item.product_name_snapshot),quantity:Number(item.quantity),conditionNote:String(item.condition_note ?? ""),
      });
    }
    for (const item of settlements) {
      const key = String(item.case_id);
      if (!settlementMap.has(key)) settlementMap.set(key, []);
      settlementMap.get(key).push({
        id:String(item.id),type:String(item.settlement_type),currencyCode:String(item.currency_code),
        amountMinor:Number(item.amount_minor),reference:String(item.reference ?? ""),recordedBy:item.recorded_by ?? null,
        createdAt:iso(item.created_at),
      });
    }
    return cases.map(item => ({
      id:String(item.id),caseNumber:String(item.case_number),caseType:String(item.case_type),status:String(item.status),
      customerId:item.customer_id == null ? null : String(item.customer_id),customerName:String(item.customer_name ?? ""),
      customerPhone:String(item.customer_phone ?? ""),publicOrderId:item.public_order_id == null ? null : String(item.public_order_id),
      salesOrderId:item.sales_order_id == null ? null : String(item.sales_order_id),currencyCode:String(item.currency_code),
      reason:String(item.reason),adminNote:String(item.admin_note ?? ""),requestedAt:iso(item.requested_at),
      updatedAt:iso(item.updated_at),items:itemMap.get(String(item.id)) ?? [],
      settlements:settlementMap.get(String(item.id)) ?? [],
    }));
  }

  async createAfterSalesCase(input, { actorId = null } = {}) {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Caso posventa no válido");
    const publicOrderId = input.publicOrderId ? id(input.publicOrderId) : null;
    const salesOrderId = input.salesOrderId ? id(input.salesOrderId) : null;
    if (Number(Boolean(publicOrderId)) + Number(Boolean(salesOrderId)) !== 1) {
      throw new TypeError("Seleccioná exactamente un pedido o venta.");
    }
    const caseType = String(input.caseType ?? "");
    if (!["return","exchange","refund"].includes(caseType)) throw new TypeError("Tipo de caso posventa no válido");
    const reason = text(input.reason,"El motivo",3,1000);
    if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 20) {
      throw new TypeError("Seleccioná entre 1 y 20 artículos.");
    }
    const requestedItems = input.items.map(item => ({
      productId:id(item.productId),
      quantity:safeInteger(item.quantity,"Cantidad",1,100),
      conditionNote:String(item.conditionNote ?? "").trim().slice(0,500),
    }));
    if (new Set(requestedItems.map(item => item.productId)).size !== requestedItems.length) {
      throw new TypeError("No repitas artículos en el mismo caso.");
    }
    const source = publicOrderId ? "public" : "sales";
    const order = publicOrderId
      ? await this.first("SELECT id,status,customer_phone,customer_email,currency_code FROM public_orders WHERE id=?",[publicOrderId])
      : await this.first("SELECT id,customer_id,currency_code FROM sales_orders WHERE id=?",[salesOrderId]);
    if (!order) return null;
    if (source === "public" && !["delivered","completed"].includes(String(order.status))) {
      throw new TypeError("El pedido debe estar entregado o completado para iniciar una gestión posventa.");
    }
    const orderId = String(order.id);
    const purchaseItems = await this.all(source === "public"
      ? "SELECT product_id,product_name_snapshot AS product_name,quantity,unit_price_minor FROM public_order_items WHERE order_id=?"
      : "SELECT product_id,product_name AS product_name,quantity,unit_sale_minor AS unit_price_minor FROM sales_order_items WHERE order_id=?",
      [orderId]);
    const availableByProduct = new Map(purchaseItems.filter(item => item.product_id != null).map(item => [
      String(item.product_id),{name:String(item.product_name),quantity:Number(item.quantity),unitPriceMinor:Number(item.unit_price_minor)},
    ]));
    if (availableByProduct.size !== purchaseItems.filter(item=>item.product_id!=null).length) {
      throw new TypeError("La venta contiene artículos duplicados; contactá soporte.");
    }
    for (const item of requestedItems) {
      const purchased = availableByProduct.get(item.productId);
      if (!purchased || item.quantity > purchased.quantity) throw new TypeError("La cantidad solicitada supera lo comprado en esa venta.");
    }
    const customerId = source === "sales"
      ? order.customer_id ?? null
      : (await this.first(
        "SELECT id FROM customers WHERE (phone<>'' AND phone=?) OR (email<>'' AND lower(email)=lower(?)) ORDER BY created_at DESC LIMIT 1",
        [String(order.customer_phone ?? ""),String(order.customer_email ?? "")],
      ))?.id ?? null;
    const previousRows = await this.all(
      "SELECT i.product_id,SUM(i.quantity)::integer AS quantity FROM after_sales_case_items i " +
      "JOIN after_sales_cases c ON c.id=i.case_id WHERE " +
      (source === "public" ? "c.public_order_id=?" : "c.sales_order_id=?") +
      " AND c.status<>'rejected' GROUP BY i.product_id",
      [orderId],
    );
    const alreadyClaimed = new Map(previousRows.map(item=>[String(item.product_id),Number(item.quantity)]));
    for (const item of requestedItems) {
      if (item.quantity + (alreadyClaimed.get(item.productId) ?? 0) > availableByProduct.get(item.productId).quantity) {
        throw new TypeError("La cantidad acumulada de devoluciones supera lo comprado.");
      }
    }
    const now = iso(this.clock());
    const caseId = id(this.idFactory());
    const caseNumber = "JB-PS-" + now.slice(0,10).replace(/-/gu,"") + "-" + caseId.replace(/[^A-Za-z0-9]/gu,"").slice(0,8).toUpperCase();
    const headerSql = source === "public"
      ? "INSERT INTO after_sales_cases(id,case_number,case_type,status,customer_id,public_order_id,reason,admin_note,requested_at,updated_at) VALUES(?,?,?,'requested',?,?,?,'',?,?) RETURNING id"
      : "INSERT INTO after_sales_cases(id,case_number,case_type,status,customer_id,sales_order_id,reason,admin_note,requested_at,updated_at) VALUES(?,?,?,'requested',?,?,?,'',?,?) RETURNING id";
    const headerValues = source === "public"
      ? [caseId,caseNumber,caseType,customerId,publicOrderId,reason,now,now]
      : [caseId,caseNumber,caseType,customerId,salesOrderId,reason,now,now];
    await this.db.batch([
      statement(this.db,headerSql,headerValues),
      ...requestedItems.map(item => statement(this.db,
        "INSERT INTO after_sales_case_items(id,case_id,product_id,product_name_snapshot,quantity,condition_note) VALUES(?,?,?,?,?,?)",
        [id(this.idFactory()),caseId,item.productId,availableByProduct.get(item.productId).name,item.quantity,item.conditionNote])),
    ], {
      validateResults: results => {
        if (rows(results[0]).length !== 1) throw new Error("After-sales case could not be persisted");
        if (results.slice(1).some(result => Number(result?.meta?.changes ?? rows(result).length) !== 1)) {
          throw new Error("After-sales case item could not be persisted");
        }
      },
    });
    return (await this.listAfterSalesCases({status:"all"})).find(item=>item.id===caseId) ?? null;
  }

  async transitionCase(caseId, { status, note = "" } = {}, { actorId = null } = {}) {
    const caseKey = id(caseId);
    const current = await this.first("SELECT id,status FROM after_sales_cases WHERE id=?",[caseKey]);
    if (!current) return null;
    const next = transitionAfterSalesCase({id:caseKey,status:String(current.status),adminNote:""}, {status,note});
    const now = iso(this.clock());
    const updated = await statement(this.db,
      "UPDATE after_sales_cases SET status=?,admin_note=?,updated_at=? WHERE id=? AND status=? RETURNING id",
      [next.status,next.adminNote,now,caseKey,current.status]).all();
    if (!rows(updated).length) {
      const error = new Error("El caso cambió mientras se procesaba.");
      error.name = "AfterSalesConflictError";
      throw error;
    }
    return (await this.listAfterSalesCases({status:"all"})).find(item=>item.id===caseKey) ?? null;
  }

  async addSettlement(caseId, input, { actorId = null } = {}) {
    const caseKey = id(caseId);
    const normalized = normalizeAfterSalesSettlement({...input,caseId:caseKey});
    if (normalized.amountMinor < 1) throw new TypeError("El importe debe ser mayor que cero.");
    const current = await this.first(
      "SELECT id,status,public_order_id,sales_order_id FROM after_sales_cases WHERE id=?",[caseKey],
    );
    if (!current) return null;
    if (!["approved","received"].includes(String(current.status))) {
      throw new TypeError("La liquidación requiere un caso aprobado o recibido.");
    }
    const source = current.public_order_id ? "public" : "sales";
    const orderId = String(current.public_order_id ?? current.sales_order_id);
    const currency = await this.first(
      source === "public" ? "SELECT currency_code FROM public_orders WHERE id=?" : "SELECT currency_code FROM sales_orders WHERE id=?",
      [orderId],
    );
    if (!currency || String(currency.currency_code) !== normalized.currencyCode) {
      throw new TypeError("La liquidación debe usar la moneda original de la venta.");
    }
    const valueRows = await this.all(
      source === "public"
        ? "SELECT ci.quantity,oi.unit_price_minor FROM after_sales_case_items ci JOIN public_order_items oi ON oi.order_id=? AND oi.product_id=ci.product_id WHERE ci.case_id=?"
        : "SELECT ci.quantity,oi.unit_sale_minor AS unit_price_minor FROM after_sales_case_items ci JOIN sales_order_items oi ON oi.order_id=? AND oi.product_id=ci.product_id WHERE ci.case_id=?",
      [orderId,caseKey],
    );
    const maximumMinor = valueRows.reduce((sum,item)=>sum+Number(item.quantity)*Number(item.unit_price_minor),0);
    const existing = await this.first("SELECT COALESCE(SUM(amount_minor),0) AS total FROM after_sales_settlements WHERE case_id=?",[caseKey]);
    if (normalized.amountMinor + Number(existing?.total ?? 0) > maximumMinor) {
      throw new TypeError("La liquidación acumulada no puede superar el valor de los artículos devueltos.");
    }
    const createdAt = iso(this.clock());
    const settlementId = id(this.idFactory());
    await statement(this.db,
      "INSERT INTO after_sales_settlements(id,case_id,settlement_type,currency_code,amount_minor,reference,recorded_by,created_at) VALUES(?,?,?,?,?,?,?,?)",
      [settlementId,caseKey,normalized.settlementType,normalized.currencyCode,normalized.amountMinor,normalized.reference,actorId,createdAt]).run();
    return (await this.listAfterSalesCases({status:"all"})).find(item=>item.id===caseKey) ?? null;
  }
}
