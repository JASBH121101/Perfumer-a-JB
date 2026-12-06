export class InventoryStockConflictError extends Error {
  constructor(message = "Las existencias cambiaron durante la operación. Actualizá el inventario y volvé a intentarlo.") {
    super(message);
    this.name = "InventoryStockConflictError";
  }
}
