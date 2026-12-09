import {
  normalizeBranch,
  normalizeInventoryTransfer,
  normalizeInventoryTransferReceipt,
  normalizeWarehouse,
  transitionInventoryTransfer,
} from "../domain/inventory-locations.mjs";

const rows = result => Array.isArray(result?.results) ? result.results : [];
const statement = (db, sql, values = []) => {
  const prepared = db.prepare(sql);
  return values.length ? prepared.bind(...values) : prepared;
};
const iso = value => {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Fecha de inventario no válida");
  return date.toISOString();
};
const changes = result => Number(result?.meta?.changes ?? rows(result).length);
const requiredId = (value, label = "Identificador") => {
  const id = String(value ?? "").trim();
  if (!/^[A-Za-z0-9._:-]{1,128}$/u.test(id)) throw new TypeError(label + " no válido");
  return id;
};

export class InventoryLocationConflictError extends Error {
  constructor(message = "La operación de inventario entró en conflicto con el estado actual.") {
    super(message);
    this.name = "InventoryLocationConflictError";
  }
}

export class InventoryLocationStockError extends Error {
  constructor(message = "La bodega no tiene existencias disponibles suficientes.") {
    super(message);
    this.name = "InventoryLocationStockError";
  }
}

export class PostgresInventoryLocationsRepository {
  constructor(database, { clock = () => new Date(), idFactory = () => globalThis.crypto.randomUUID() } = {}) {
    if (!database || typeof database.prepare !== "function" || typeof database.batch !== "function") {
      throw new TypeError("A transactional PostgreSQL database adapter is required");
    }
    this.db = database;
    this.clock = clock;
    this.idFactory = idFactory;
  }

  now() { return iso(this.clock()); }
  async all(sql, values = []) {
    const result = await statement(this.db, sql, values).all();
    if (result?.success === false) throw new Error("Inventory location query failed");
    return rows(result);
  }
  async first(sql, values = []) {
    const result = await statement(this.db, sql, values).first();
    return result ?? null;
  }
  async transaction(statements, validate) {
    return this.db.batch(statements, {
      validateResults: results => {
        if (typeof validate === "function") validate(results);
      },
    });
  }

  async listBranches() {
    const result = await this.all(
      "SELECT b.id,b.code,b.name,b.address,b.phone,b.is_active,b.created_at,b.updated_at," +
      "COUNT(DISTINCT w.id)::integer AS warehouse_count " +
      "FROM store_branches b LEFT JOIN warehouses w ON w.branch_id=b.id " +
      "GROUP BY b.id ORDER BY b.name,b.code",
    );
    return result.map(row => ({
      id: String(row.id), code: String(row.code), name: String(row.name),
      address: String(row.address ?? ""), phone: String(row.phone ?? ""),
      isActive: row.is_active === true, warehouseCount: Number(row.warehouse_count),
      createdAt: iso(row.created_at), updatedAt: iso(row.updated_at),
    }));
  }

  async saveBranch(input) {
    const branch = normalizeBranch(input);
    const id = branch.id ?? requiredId(this.idFactory(), "Branch id");
    const now = this.now();
    if (branch.id) {
      const result = await statement(this.db,
        "UPDATE store_branches SET code=?,name=?,address=?,phone=?,is_active=?,updated_at=? WHERE id=? RETURNING id",
        [branch.code, branch.name, branch.address, branch.phone, branch.isActive, now, id]).run();
      if (!changes(result)) throw new InventoryLocationConflictError("La sucursal no existe.");
    } else {
      const warehouseId = requiredId(this.idFactory(), "Warehouse id");
      await this.transaction([
        statement(this.db,
          "SELECT p.id FROM products p ORDER BY p.id FOR UPDATE"),
        statement(this.db,
          "INSERT INTO store_branches(id,code,name,address,phone,is_active,created_at,updated_at) VALUES(?,?,?,?,?,TRUE,?,?) RETURNING id",
          [id, branch.code, branch.name, branch.address, branch.phone, now, now]),
        statement(this.db,
          "INSERT INTO warehouses(id,branch_id,code,name,is_primary,is_active,created_at,updated_at) VALUES(?,?, 'MAIN','Bodega principal',TRUE,TRUE,?,?) RETURNING id",
          [warehouseId, id, now, now]),
        statement(this.db,
          "INSERT INTO inventory_location_stock(warehouse_id,product_id,quantity,reserved_quantity,updated_at) " +
          "SELECT ?,p.id,GREATEST(0,COALESCE(p.stock_quantity,0)),0,? FROM products p " +
          "WHERE COALESCE(p.stock_quantity,0)>0 AND NOT EXISTS (SELECT 1 FROM inventory_location_stock existing WHERE existing.product_id=p.id) ON CONFLICT(warehouse_id,product_id) DO NOTHING",
          [warehouseId, now]),
      ], results => {
        if (!changes(results[1]) || !changes(results[2])) throw new InventoryLocationConflictError("No se pudo crear la sucursal y su bodega principal.");
      });
    }
    return (await this.listBranches()).find(item => item.id === id) ?? null;
  }

  async listWarehouses({ branchId = null } = {}) {
    const values = [];
    let where = "";
    if (branchId) { where = "WHERE w.branch_id=?"; values.push(requiredId(branchId, "Branch id")); }
    const result = await this.all(
      "SELECT w.id,w.branch_id,w.code,w.name,w.address,w.is_primary,w.is_active,w.created_at,w.updated_at,b.name AS branch_name " +
      "FROM warehouses w JOIN store_branches b ON b.id=w.branch_id " + where +
      " ORDER BY b.name,w.is_primary DESC,w.name",
      values,
    );
    return result.map(row => ({
      id: String(row.id), branchId: String(row.branch_id), branchName: String(row.branch_name),
      code: String(row.code), name: String(row.name), address: String(row.address ?? ""), isPrimary: row.is_primary === true,
      isActive: row.is_active === true, createdAt: iso(row.created_at), updatedAt: iso(row.updated_at),
    }));
  }

  async saveWarehouse(input) {
    const warehouse = normalizeWarehouse(input);
    const id = warehouse.id ?? requiredId(this.idFactory(), "Warehouse id");
    const now = this.now();
    const result = warehouse.id
      ? await statement(this.db,
        "UPDATE warehouses SET code=?,name=?,address=?,is_active=?,updated_at=? WHERE id=? AND branch_id=? RETURNING id",
        [warehouse.code, warehouse.name, warehouse.address, warehouse.isActive, now, id, warehouse.branchId]).run()
      : await statement(this.db,
        "INSERT INTO warehouses(id,branch_id,code,name,address,is_primary,is_active,created_at,updated_at) " +
        "SELECT ?,b.id,?,?,?,FALSE,?, ?, ? FROM store_branches b WHERE b.id=? AND b.is_active=TRUE RETURNING id",
        [id, warehouse.code, warehouse.name, warehouse.address, warehouse.isActive, now, now, warehouse.branchId]).run();
    if (!changes(result)) throw new InventoryLocationConflictError("La sucursal no existe o la bodega ya no está disponible.");
    return (await this.listWarehouses({ branchId: warehouse.branchId })).find(item => item.id === id) ?? null;
  }

  async listStock({ warehouseId } = {}) {
    const id = requiredId(warehouseId, "Warehouse id");
    const result = await this.all(
      "WITH active_order_reservations AS (" +
      " SELECT ri.product_id,SUM(ri.quantity)::integer AS quantity " +
      " FROM inventory_reservation_items ri JOIN inventory_reservations r ON r.id=ri.reservation_id " +
      " WHERE r.status='active' GROUP BY ri.product_id" +
      "), ranked_stock AS (" +
      " SELECT s.warehouse_id,s.product_id,s.quantity,s.reserved_quantity,s.updated_at," +
      " p.name AS product_name,p.sku,p.stock_quantity,w.name AS warehouse_name," +
      " COALESCE(a.quantity,0)::integer AS active_order_reserved," +
      " (s.quantity-s.reserved_quantity)::integer AS location_free," +
      " COALESCE(SUM(s.quantity-s.reserved_quantity) OVER (" +
      "  PARTITION BY s.product_id ORDER BY " +
      "  CASE WHEN w.id=(SELECT id FROM warehouses WHERE is_primary=TRUE ORDER BY created_at,id LIMIT 1) THEN 0 ELSE 1 END," +
      "  w.created_at,w.id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING" +
      " ),0)::integer AS free_before " +
      " FROM inventory_location_stock s JOIN products p ON p.id=s.product_id " +
      " JOIN warehouses w ON w.id=s.warehouse_id " +
      " LEFT JOIN active_order_reservations a ON a.product_id=s.product_id" +
      ") SELECT warehouse_id,product_id,quantity,reserved_quantity,updated_at,product_name,sku,stock_quantity," +
      " warehouse_name,GREATEST(0,LEAST(location_free,active_order_reserved-free_before))::integer AS sales_reserved_quantity " +
      " FROM ranked_stock WHERE warehouse_id=? ORDER BY product_name,product_id",
      [id],
    );
    return result.map(row => {
      const quantity = Number(row.quantity);
      const reservedQuantity = Number(row.reserved_quantity);
      const salesReservedQuantity = Number(row.sales_reserved_quantity);
      return {
        warehouseId: String(row.warehouse_id), warehouseName: String(row.warehouse_name),
        productId: String(row.product_id), productName: String(row.product_name),
        sku: row.sku == null ? "" : String(row.sku),
        quantity, reservedQuantity, salesReservedQuantity,
        availableQuantity: quantity - reservedQuantity - salesReservedQuantity,
        aggregateQuantity: Number(row.stock_quantity), updatedAt: iso(row.updated_at),
      };
    });
  }

  async listTransfers({ limit = 100 } = {}) {
    const records = await this.all(
      "SELECT t.id,t.transfer_number,t.source_warehouse_id,t.destination_warehouse_id,t.status,t.note," +
      "t.created_by,t.received_by,t.created_at,t.updated_at,sw.name AS source_name,dw.name AS destination_name " +
      "FROM inventory_transfers t JOIN warehouses sw ON sw.id=t.source_warehouse_id " +
      "JOIN warehouses dw ON dw.id=t.destination_warehouse_id ORDER BY t.created_at DESC LIMIT ?",
      [Math.max(1, Math.min(200, Number(limit) || 100))],
    );
    if (!records.length) return [];
    const ids = records.map(row => String(row.id));
    const placeholders = ids.map(() => "?").join(",");
    const items = await this.all(
      "SELECT i.transfer_id,i.product_id,i.quantity,i.received_quantity,i.missing_quantity,i.receipt_note,p.name AS product_name,p.sku " +
      "FROM inventory_transfer_items i JOIN products p ON p.id=i.product_id " +
      "WHERE i.transfer_id IN (" + placeholders + ") ORDER BY p.name",
      ids,
    );
    const grouped = new Map();
    for (const item of items) {
      const key = String(item.transfer_id);
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push({
        productId: String(item.product_id), productName: String(item.product_name),
        sku: item.sku == null ? "" : String(item.sku),
        quantity: Number(item.quantity), receivedQuantity: Number(item.received_quantity),
        missingQuantity: Number(item.missing_quantity ?? 0), receiptNote: String(item.receipt_note ?? ""),
      });
    }
    return records.map(row => ({
      id: String(row.id), transferNumber: String(row.transfer_number),
      sourceWarehouseId: String(row.source_warehouse_id), sourceWarehouseName: String(row.source_name),
      destinationWarehouseId: String(row.destination_warehouse_id), destinationWarehouseName: String(row.destination_name),
      status: String(row.status), note: String(row.note ?? ""),
      createdBy: row.created_by == null ? null : String(row.created_by),
      receivedBy: row.received_by == null ? null : String(row.received_by),
      createdAt: iso(row.created_at), updatedAt: iso(row.updated_at), items: grouped.get(String(row.id)) ?? [],
    }));
  }

  async createTransfer(input, { actorId = null } = {}) {
    const transfer = normalizeInventoryTransfer(input);
    const id = transfer.id ?? requiredId(this.idFactory(), "Transfer id");
    const now = this.now();
    const transferNumber = "TRF-" + now.slice(0, 10).replaceAll("-", "") + "-" + id.slice(0, 8).toUpperCase();
    const productIds = transfer.items.map(item => item.productId);
    const marks = productIds.map(() => "?").join(",");
    const statements = [
      statement(this.db,
        "SELECT p.id FROM products p WHERE p.id IN (" + marks + ") ORDER BY p.id FOR UPDATE",
        productIds),
      statement(this.db,
        "INSERT INTO inventory_transfers(id,transfer_number,source_warehouse_id,destination_warehouse_id,status,note,created_by,created_at,updated_at) " +
        "SELECT ?,?,src.id,dst.id,'draft',?,?,?,? FROM warehouses src JOIN warehouses dst ON dst.id=? " +
        "JOIN store_branches sb ON sb.id=src.branch_id JOIN store_branches db ON db.id=dst.branch_id " +
        "WHERE src.id=? AND src.is_active=TRUE AND dst.is_active=TRUE AND sb.is_active=TRUE AND db.is_active=TRUE RETURNING id",
        [id, transferNumber, transfer.note, actorId, now, now, transfer.destinationWarehouseId, transfer.sourceWarehouseId]),
    ];
    for (const item of transfer.items) {
      statements.push(statement(this.db,
        "INSERT INTO inventory_transfer_items(transfer_id,product_id,quantity,received_quantity) " +
        "SELECT ?,p.id,?,0 FROM products p WHERE p.id=? RETURNING product_id",
        [id, item.quantity, item.productId]));
      statements.push(statement(this.db,
        "UPDATE inventory_location_stock s SET reserved_quantity=s.reserved_quantity+?,updated_at=? " +
        "FROM products p WHERE s.warehouse_id=? AND s.product_id=? AND p.id=s.product_id " +
        "AND s.quantity-s.reserved_quantity>=? " +
        "AND p.stock_quantity - COALESCE((SELECT SUM(ri.quantity) FROM inventory_reservation_items ri " +
        "JOIN inventory_reservations active_r ON active_r.id=ri.reservation_id " +
        "WHERE ri.product_id=s.product_id AND active_r.status='active'),0) " +
        "- COALESCE((SELECT SUM(other.reserved_quantity) FROM inventory_location_stock other WHERE other.product_id=s.product_id),0) >= ? " +
        "RETURNING s.product_id",
        [item.quantity, now, transfer.sourceWarehouseId, item.productId, item.quantity, item.quantity]));
    }
    await this.transaction(statements, results => {
      if (rows(results[0]).length !== transfer.items.length) {
        throw new InventoryLocationConflictError("Uno de los productos de la transferencia ya no existe.");
      }
      if (changes(results[1]) !== 1) throw new InventoryLocationConflictError("Las bodegas de origen y destino deben existir y estar activas.");
      for (let index = 0; index < transfer.items.length; index += 1) {
        if (changes(results[2 + index * 2]) !== 1) throw new InventoryLocationConflictError("Uno de los productos de la transferencia no existe.");
        if (changes(results[3 + index * 2]) !== 1) {
          throw new InventoryLocationStockError("No hay existencias globales libres y ubicadas suficientes para reservar " + transfer.items[index].productId + ".");
        }
      }
    });
    return (await this.listTransfers()).find(item => item.id === id) ?? null;
  }

  async transitionTransfer(transferId, status, {
    actorId = null, receivedItems = null,
  } = {}) {
    const id = requiredId(transferId, "Transfer id");
    const current = await this.first("SELECT * FROM inventory_transfers WHERE id=?", [id]);
    if (!current) return null;
    const next = status;
    // Domain transition validation rejects skipped and repeated transitions.
    const transferState = { status: String(current.status) };
    transitionInventoryTransfer(transferState, next);
    const plannedItems = await this.all(
      "SELECT product_id,quantity,received_quantity,missing_quantity,receipt_note FROM inventory_transfer_items WHERE transfer_id=? ORDER BY product_id",
      [id],
    );
    const receipt = status === "received"
      ? normalizeInventoryTransferReceipt({ items: receivedItems }, plannedItems.map(row => ({
          productId: String(row.product_id), quantity: Number(row.quantity),
        })))
      : null;
    const transitionStatement = () => statement(this.db,
      "UPDATE inventory_transfers SET status=?,received_by=?,updated_at=? WHERE id=? AND status=? RETURNING id",
      [next, status === "received" ? actorId : current.received_by, this.now(), id, current.status]);
    const statements = [
      statement(this.db,
        "SELECT p.id FROM products p WHERE p.id IN (" +
        "SELECT product_id FROM inventory_transfer_items WHERE transfer_id=?) ORDER BY p.id FOR UPDATE",
        [id]),
    ];
    if (status === "in_transit") {
      for (const item of plannedItems) statements.push(statement(this.db,
        "UPDATE inventory_location_stock SET quantity=quantity-?,reserved_quantity=reserved_quantity-?,updated_at=? " +
        "WHERE warehouse_id=? AND product_id=? AND quantity>=? AND reserved_quantity>=?",
        [Number(item.quantity), Number(item.quantity), this.now(), current.source_warehouse_id, item.product_id, Number(item.quantity), Number(item.quantity)]));
      statements.push(transitionStatement());
    } else if (status === "cancelled") {
      for (const item of plannedItems) statements.push(statement(this.db,
        "UPDATE inventory_location_stock SET reserved_quantity=reserved_quantity-?,updated_at=? " +
        "WHERE warehouse_id=? AND product_id=? AND reserved_quantity>=? AND quantity>=reserved_quantity",
        [Number(item.quantity), this.now(), current.source_warehouse_id, item.product_id, Number(item.quantity)]));
      statements.push(transitionStatement());
    } else if (status === "received") {
      for (const item of receipt.items) {
        const plannedItem = plannedItems.find(row => String(row.product_id) === item.productId);
        if (!plannedItem) throw new InventoryLocationConflictError("El detalle de recepción no coincide con la transferencia.");
        statements.push(statement(this.db,
          "INSERT INTO inventory_location_stock(warehouse_id,product_id,quantity,reserved_quantity,updated_at) " +
          "VALUES(?,?,?,0,?) ON CONFLICT(warehouse_id,product_id) DO UPDATE SET " +
          "quantity=inventory_location_stock.quantity+EXCLUDED.quantity,updated_at=EXCLUDED.updated_at " +
          "RETURNING product_id",
          [current.destination_warehouse_id, item.productId, item.receivedQuantity, this.now()]));
        statements.push(statement(this.db,
          "UPDATE inventory_transfer_items SET received_quantity=?,missing_quantity=?,receipt_note=? " +
          "WHERE transfer_id=? AND product_id=? AND quantity=?",
          [item.receivedQuantity, item.missingQuantity, item.receiptNote, id, item.productId,
            Number(plannedItem.quantity)]));
      }
      statements.push(transitionStatement());
    } else {
      throw new TypeError("Estado de transferencia no reconocido");
    }
    await this.transaction(statements, results => {
      if (rows(results[0]).length !== plannedItems.length) {
        throw new InventoryLocationConflictError("La transferencia perdió uno de sus productos.");
      }
      for (let index = 1; index < results.length - 1; index += 1) {
        if (changes(results[index]) !== 1) {
          if (status === "in_transit" || status === "cancelled") throw new InventoryLocationStockError();
          throw new InventoryLocationConflictError("No se pudo registrar la recepción del producto.");
        }
      }
      if (changes(results.at(-1)) !== 1) throw new InventoryLocationConflictError("La transferencia cambió de estado; actualizá la lista.");
    });
    return (await this.listTransfers()).find(item => item.id === id) ?? null;
  }
}
