const validId = value => {
  const id = String(value ?? "").trim();
  if (!/^[A-Za-z0-9._:-]{1,128}$/u.test(id)) throw new TypeError("Identificador no válido");
  return id;
};
const positiveInt = (value, label) => {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1 || number > 1000000) throw new TypeError(label + " no válida");
  return number;
};

export function normalizeBranch(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Sucursal no válida");
  const code = String(input.code ?? "").trim().toUpperCase();
  const name = String(input.name ?? "").trim().replace(/\s+/gu, " ");
  const address = String(input.address ?? "").trim();
  const phone = String(input.phone ?? "").trim();
  if (!/^[A-Z0-9_-]{2,20}$/u.test(code)) throw new TypeError("Código de sucursal no válido");
  if (name.length < 2 || name.length > 100) throw new TypeError("Nombre de sucursal no válido");
  if (address.length > 300 || phone.length > 32) throw new TypeError("Datos de contacto de sucursal no válidos");
  return {
    id: input.id ? validId(input.id) : null,
    code, name, address, phone, isActive: input.isActive !== false,
  };
}

export function normalizeWarehouse(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Bodega no válida");
  const code = String(input.code ?? "").trim().toUpperCase();
  const name = String(input.name ?? "").trim().replace(/\s+/gu, " ");
  if (!/^[A-Z0-9_-]{2,20}$/u.test(code)) throw new TypeError("Código de bodega no válido");
  if (name.length < 2 || name.length > 100) throw new TypeError("Nombre de bodega no válido");
  const address = String(input.address ?? "").trim();
  if (address.length > 300) throw new TypeError("Dirección de bodega no válida");
  return {
    id: input.id ? validId(input.id) : null,
    branchId: validId(input.branchId), code, name, address,
    isPrimary: input.isPrimary === true, isActive: input.isActive !== false,
  };
}

export function normalizeInventoryTransfer(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Transferencia no válida");
  const sourceWarehouseId = validId(input.sourceWarehouseId);
  const destinationWarehouseId = validId(input.destinationWarehouseId);
  if (sourceWarehouseId === destinationWarehouseId) throw new TypeError("La bodega de origen debe ser distinta a la de destino");
  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 100) {
    throw new TypeError("La transferencia debe incluir entre 1 y 100 productos");
  }
  const items = input.items.map(item => ({
    productId: validId(item?.productId),
    quantity: positiveInt(item?.quantity, "Cantidad"),
  }));
  if (new Set(items.map(item => item.productId)).size !== items.length) {
    throw new TypeError("No se permiten productos duplicados en la transferencia");
  }
  return {
    id: input.id ? validId(input.id) : null,
    sourceWarehouseId, destinationWarehouseId,
    note: String(input.note ?? "").trim().slice(0, 500),
    items,
  };
}

export function normalizeInventoryTransferReceipt(input, plannedItems) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Recepción de transferencia no válida");
  if (!Array.isArray(plannedItems) || plannedItems.length < 1 || plannedItems.length > 100) {
    throw new TypeError("Detalle planificado de transferencia no válido");
  }
  const planned = new Map(plannedItems.map(item => [
    validId(item.productId),
    positiveInt(item.quantity, "Cantidad planificada"),
  ]));
  if (planned.size !== plannedItems.length) throw new TypeError("El detalle planificado contiene productos duplicados");
  const supplied = input.items == null ? null : input.items;
  if (supplied !== null && !Array.isArray(supplied)) throw new TypeError("Detalle de recepción no válido");
  if (supplied !== null && supplied.length !== planned.size) {
    throw new TypeError("La recepción debe declarar todos los productos planificados");
  }
  const received = new Map();
  for (const item of supplied ?? []) {
    const productId = validId(item?.productId);
    if (!planned.has(productId) || received.has(productId)) {
      throw new TypeError("La recepción contiene productos desconocidos o duplicados");
    }
    const quantity = Number(item.receivedQuantity);
    const missingQuantity = item.missingQuantity === undefined
      ? 0
      : Number(item.missingQuantity);
    if (!Number.isSafeInteger(quantity) || quantity < 0 ||
        !Number.isSafeInteger(missingQuantity) || missingQuantity < 0 ||
        quantity + missingQuantity !== planned.get(productId)) {
      throw new TypeError("Las cantidades recibidas y faltantes deben conciliar exactamente con lo enviado");
    }
    const receiptNote = String(item.receiptNote ?? "").trim().slice(0, 500);
    if (missingQuantity > 0 && receiptNote.length < 3) {
      throw new TypeError("Documentá el motivo de cada faltante antes de cerrar la recepción");
    }
    received.set(productId, { receivedQuantity: quantity, missingQuantity, receiptNote });
  }
  return {
    items: [...planned].map(([productId, quantity]) => ({
      productId,
      ...(supplied === null
        ? { receivedQuantity: quantity, missingQuantity: 0, receiptNote: "" }
        : received.get(productId)),
    })),
  };
}

export function calculateAvailableLocationStock({ quantity, reservedQuantity }) {
  const total = Number(quantity), reserved = Number(reservedQuantity);
  if (!Number.isSafeInteger(total) || total < 0 || !Number.isSafeInteger(reserved) || reserved < 0 || reserved > total) {
    throw new TypeError("Existencia o reserva no válida");
  }
  return total - reserved;
}

const transitions = Object.freeze({
  draft: ["in_transit", "cancelled"],
  in_transit: ["received"],
  received: [],
  cancelled: [],
});

export function transitionInventoryTransfer(transfer, status) {
  if (!transfer || !transitions[transfer.status] || !transitions[transfer.status].includes(status)) {
    throw new TypeError("Transición de transferencia no permitida");
  }
  return { ...transfer, status };
}
