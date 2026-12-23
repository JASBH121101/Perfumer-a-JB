/**
 * Pure grouping helpers for the Admin credit portfolio.
 * Accounts are grouped by stable customer ID and currency; unlinked sales remain separate.
 */
export function groupCreditOrdersByCustomer(orders) {
  const groups = new Map();
  for (const [index, order] of (Array.isArray(orders) ? orders : []).entries()) {
    if (!order || typeof order !== "object") continue;
    const customerId = String(order.customerId ?? "").trim();
    const currency = String(order.currency ?? "").trim().toUpperCase() || "NIO";
    const orderId = String(order.id ?? order.orderId ?? "unidentified-" + index);
    const key = customerId
      ? currency + ":customer:" + customerId
      : currency + ":order:" + orderId;
    let account = groups.get(key);
    if (!account) {
      account = {
        key,
        customerId: customerId || null,
        customerName: String(order.customerName ?? "").trim() || "Cliente sin nombre",
        currency,
        orders: [],
        purchases: 0,
        collected: 0,
        waived: 0,
        outstanding: 0,
        overdueOrders: 0,
        latestSoldAt: "",
        nextDueDate: null,
      };
      groups.set(key, account);
    }
    account.orders.push(order);
    account.purchases += Number(order.total ?? 0) || 0;
    account.collected += Number(order.paid ?? 0) || 0;
    account.waived += Number(order.waived ?? 0) || 0;
    const balance = Math.max(0, Number(order.balance ?? 0) || 0);
    account.outstanding += balance;
    if (balance > 0 && order.dueDate) {
      const dueDate = String(order.dueDate);
      if (!account.nextDueDate || dueDate < account.nextDueDate) account.nextDueDate = dueDate;
    }
    if (balance > 0 && order.isOverdue === true) account.overdueOrders += 1;
    const soldAt = String(order.soldAt ?? "");
    if (soldAt > account.latestSoldAt) account.latestSoldAt = soldAt;
  }
  return [...groups.values()].map(account => {
    account.orders.sort((a, b) =>
      String(b.soldAt ?? "").localeCompare(String(a.soldAt ?? "")) ||
      String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))
    );
    account.orderCount = account.orders.length;
    return account;
  }).sort((a, b) =>
    b.latestSoldAt.localeCompare(a.latestSoldAt) ||
    a.customerName.localeCompare(b.customerName, "es", { sensitivity: "base" })
  );
}

export function filterCreditAccounts(accounts, filter = "pending") {
  const rows = Array.isArray(accounts) ? accounts : [];
  return filter === "settled"
    ? rows.filter(account => Number(account.outstanding) <= 0)
    : rows.filter(account => Number(account.outstanding) > 0);
}
