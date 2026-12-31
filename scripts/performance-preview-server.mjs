import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { realpath, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import {
  DEFAULT_STOREFRONT_SETTINGS,
  normalizeStorefrontSettings,
  resolvePublicStorefrontSettings
} from "../src/domain/storefront-settings.mjs";
import { normalizeCatalogSettings } from "../src/domain/catalog-settings.mjs";
import { DEFAULT_CURRENCY_SETTINGS, normalizeCurrencySettings } from "../src/domain/currency-settings.mjs";
import { normalizeAfterSalesPolicy } from "../src/domain/after-sales-policy.mjs";

const root = await realpath(resolve(process.env.PREVIEW_ROOT || "public"));
const axeFile = process.env.AXE_SCRIPT ? await realpath(resolve(process.env.AXE_SCRIPT)) : null;
const port = Number(process.env.PREVIEW_PORT || 8788);
const host = "127.0.0.1";
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".avif": "image/avif",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".json": "application/json; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
const sendJson = (response, status, payload) => {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  response.end(body);
};

const sampleProducts = [
  {
    id: "qa-product-1",
    slug: "aroma-muestra-a",
    name: "Aroma de muestra A",
    description: "Producto ficticio para medir la presentación del catálogo.",
    categoryName: "Perfume/Fragancia",
    catalogCategoryId: "qa-category-perfume-fragancia",
    productType: "perfume",
    prices: [{ amount: 650, currency: "NIO" }],
    attributes: {
      brand: "JB QA",
      classification: "Inspiración",
      commercialFamily: "Diseñador",
      olfactoryFamily: "Amaderada",
      topNotes: "Cítricos",
      heartNotes: "Especias",
      baseNotes: "Maderas"
    },
    images: [{ path: "/assets/logo-jb-mark.svg" }]
  },
  {
    id: "qa-product-2",
    slug: "aroma-muestra-b",
    name: "Aroma de muestra B",
    description: "Segundo producto ficticio para la prueba de carga.",
    categoryName: "Body mist",
    catalogCategoryId: "qa-category-body-mist",
    productType: "body_mist",
    prices: [{ amount: 720, currency: "NIO" }],
    attributes: {
      brand: "JB QA",
      classification: "Inspiración",
      commercialFamily: "Árabe",
      olfactoryFamily: "Oriental"
    },
    images: [{ path: "/assets/logo-jb-mark.svg" }]
  }
];

const adminBootstrap = {
  products: [],
  categories: [
    { id: "qa-category-perfumes", name: "Perfumes", slug: "perfumes", templateId: "perfumes", departmentId: "beauty", isActive: false, sortOrder: 0 },
    { id: "qa-category-body-mist", name: "Body mist", slug: "body-mist", templateId: "body-mist", departmentId: "beauty", isActive: true, sortOrder: 1 },
    { id: "qa-category-sets", name: "Sets", slug: "sets", templateId: "sets", departmentId: "beauty", isActive: false, sortOrder: 2 },
    { id: "qa-category-decants", name: "Decants", slug: "decants", templateId: "decants", departmentId: "beauty", isActive: false, sortOrder: 3 },
    { id: "qa-category-perfume-fragancia", name: "Perfume/Fragancia", slug: "perfume-fragancia", templateId: "perfumes", departmentId: "beauty", isActive: true, sortOrder: 4 }
  ],
  currencies: [
    { code: "NIO", name: "Córdoba nicaragüense", symbol: "C$", enabled: true },
    { code: "USD", name: "Dólar estadounidense", symbol: "$", enabled: true }
  ],
  contacts: [],
  settings: { primaryCurrency: "NIO", photosEnabled: true },
  currencySettings: { baseCurrency: "NIO", usdToNioRate: 36.5 }
};
// All catalog, category, contact and product writes in this preview remain in process memory.
const initialAdminCategories = structuredClone(adminBootstrap.categories);
let syntheticContactSequence = 0;
let syntheticCategorySequence = 0;
let syntheticCatalogCrudEnabled = false;
let catalogSettings = {
  primaryCurrency: adminBootstrap.settings.primaryCurrency,
  photosEnabled: adminBootstrap.settings.photosEnabled,
  catalogFacetVisibility: "auto",
};
let currencySettings={...DEFAULT_CURRENCY_SETTINGS};
let syntheticProducts = [];
let syntheticProductSequence = 0;
let syntheticSales = [];
let syntheticSaleSequence = 0;
let syntheticSaleOrders = [];
let syntheticSaleOrderSequence = 0;
let syntheticPublicOrders = [];
let syntheticPublicOrderSequence = 0;
let syntheticAfterSalesPolicy = { ...normalizeAfterSalesPolicy(), updatedAt: null };
let syntheticReservationSequence = 0;
let syntheticDeliveryZones = [];
let syntheticDeliveryCarriers = [];
let syntheticDeliverySequence = 0;
let syntheticDeliveryEventSequence = 0;
let syntheticCustomers = [];
let syntheticCustomerSequence = 0;
let syntheticPaymentSequence = 0;
let syntheticStockMovements = [];
let syntheticMovementSequence = 0;
let syntheticOperatingExpenses = [];
let syntheticOperatingExpenseSequence = 0;
let syntheticSuppliers = [];
let syntheticBankAccounts = [
  {
    id: "qa-bank-account-nio", bankName: "LAFISE", holderName: "Titular de prueba",
    accountAlias: "Cuenta QA NIO", currency: "NIO", isActive: true,
    balance: 100000, balanceMinor: 10000000, movementCount: 1,
    createdAt: "2026-12-12T12:00:00.000Z", updatedAt: "2026-12-12T12:00:00.000Z"
  },
  {
    id: "qa-bank-account-usd", bankName: "BAC", holderName: "Titular de prueba",
    accountAlias: "Cuenta QA USD", currency: "USD", isActive: true,
    balance: 1000, balanceMinor: 100000, movementCount: 1,
    createdAt: "2026-12-12T12:00:00.000Z", updatedAt: "2026-12-12T12:00:00.000Z"
  }
];
let syntheticBankTransactions = [];
let syntheticPurchases = [];
let syntheticPurchasePayments = new Map();
let syntheticPurchaseSequence = 0;
let syntheticCashRegisterSession = null;
let syntheticCashRegisterMovements = [];
let syntheticCashRegisterSequence = 0;
let syntheticBootstrapFailures = 0;
// This state exists only for the lifetime of the local QA preview process.

function recordSyntheticStockMovement({ productId = null, productName, type, quantityChange, quantityBefore, quantityAfter, reason, referenceId = null }) {
  if (!Number.isSafeInteger(quantityChange) || quantityChange === 0) return;
  syntheticStockMovements.unshift({
    id: "qa-stock-movement-" + (++syntheticMovementSequence),
    productId, productName: String(productName || "Producto de prueba"), type,
    quantityChange, quantityBefore, quantityAfter, reason: String(reason || ""), referenceId,
    createdAt: new Date().toISOString()
  });
}
function buildSyntheticSalesSummary(url = null) {
  const groups = new Map();
  let from = null, to = null;
  const period = url?.searchParams?.get("period") || "all";
  if (period === "month") {
    const month = url.searchParams.get("month") || new Date().toISOString().slice(0, 7);
    if (/^\d{4}-(0[1-9]|1[0-2])$/u.test(month)) {
      const [year, monthNumber] = month.split("-").map(Number);
      from = month + "-01";
      to = new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
    }
  } else if (period === "30d") {
    from = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  }
  const withinRange = date => (!from || String(date) >= from) && (!to || String(date) <= to);
  const ensure = currency => {
    let group = groups.get(currency);
    if (!group) {
      group = { currency, saleCount: 0, units: 0, revenue: 0, cost: 0, expenses: 0, operatingExpenses: 0, collected: 0, outstanding: 0 };
      groups.set(currency, group);
    }
    return group;
  };
  const add = (sale, revenue, cost, units, expenses, collected = revenue, outstanding = 0) => {
    const group = ensure(sale.currency);
    group.saleCount++;
    group.units += units;
    group.revenue += revenue;
    group.cost += cost;
    group.expenses += expenses;
    group.collected += collected;
    group.outstanding += outstanding;
  };
  for (const sale of syntheticSales.filter(item => withinRange(item.soldAt))) add(sale, sale.unitSalePrice * sale.quantity, sale.unitCost * sale.quantity, sale.quantity, sale.extraExpense);
  for (const order of syntheticSaleOrders.filter(item => withinRange(item.soldAt))) add(order, order.total, order.totalCost, order.quantity, order.extraExpense, order.paid, order.balance);
  for (const expense of syntheticOperatingExpenses.filter(item => withinRange(item.expenseDate))) ensure(expense.currency).operatingExpenses += expense.amount;
  return [...groups.values()].map(group => ({
    ...group, grossProfit: group.revenue - group.cost,
    totalExpenses: group.expenses + group.operatingExpenses,
    netProfit: group.revenue - group.cost - group.expenses - group.operatingExpenses
  }));
}
function buildSyntheticFinanceReconciliation(url = null) {
  const baseCurrency = adminBootstrap.currencySettings?.baseCurrency || "NIO";
  const period = url?.searchParams?.get("period") || "all";
  const month = url?.searchParams?.get("month") || new Date().toISOString().slice(0,7);
  const now = new Date();
  const from = period === "30d"
    ? new Date(now.getTime() - 30 * 86400000).toISOString().slice(0,10)
    : period === "month" ? month + "-01" : null;
  const to = period === "month"
    ? new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).toISOString().slice(0,10)
    : null;
  const inRange = value => (!from || String(value) >= from) && (!to || String(value) <= to);
  const payments = syntheticSaleOrders.flatMap(order => (order.payments || [])
    .filter(payment => inRange(payment.paidAt || order.soldAt))
    .map(payment => ({
      direction:"inflow",source:"sale",paymentMethod:payment.paymentMethod||"other",
      currency:payment.currency||order.currency,amount:Number(payment.amount||0),
      baseCurrency:payment.baseCurrency===baseCurrency?baseCurrency:null,
      baseAmount:payment.baseCurrency===baseCurrency?Number(payment.baseAmount||0):null,
      eventCount:1,unconvertedCount:payment.baseCurrency===baseCurrency?0:1
    })));
  for (const purchase of syntheticPurchases) {
    const supplierPayments = syntheticPurchasePayments.get(purchase.id) || [];
    for (const payment of supplierPayments.filter(item=>inRange(item.paidAt||purchase.purchasedAt))) {
      payments.push({
        direction:"outflow",source:"purchase",paymentMethod:payment.paymentMethod||"other",
        currency:payment.currency||purchase.currency,amount:Number(payment.amount||0),
        baseCurrency:payment.baseCurrency===baseCurrency?baseCurrency:null,
        baseAmount:payment.baseCurrency===baseCurrency?Number(payment.baseAmount||0):null,
        eventCount:1,unconvertedCount:payment.baseCurrency===baseCurrency?0:1
      });
    }
  }
  for (const expense of syntheticOperatingExpenses.filter(item=>inRange(item.expenseDate))) {
    payments.push({
      direction:"outflow",source:"operating_expense",paymentMethod:expense.paymentMethod||"other",
      currency:expense.currency,amount:Number(expense.amount||0),
      baseCurrency:expense.baseCurrency===baseCurrency?baseCurrency:null,
      baseAmount:expense.baseCurrency===baseCurrency?Number(expense.baseAmount||0):null,
      eventCount:1,unconvertedCount:expense.baseCurrency===baseCurrency?0:1
    });
  }
  const groupMap = new Map();
  for(const event of payments){
    const key=[event.direction,event.source,event.paymentMethod,event.currency,event.baseCurrency||""].join("|");
    const current=groupMap.get(key)||{...event,eventCount:0,amount:0,baseAmount:event.baseCurrency?0:null,unconvertedCount:0};
    current.eventCount++;
    current.amount+=event.amount;
    if(current.baseAmount!==null&&event.baseAmount!==null)current.baseAmount+=event.baseAmount;
    current.unconvertedCount+=event.unconvertedCount;
    groupMap.set(key,current);
  }
  const summaryRows=buildSyntheticSalesSummary(url);
  const summary=summaryRows.filter(row=>row.currency===baseCurrency).reduce((result,row)=>({
    saleOrderCount:result.saleOrderCount+Number(row.saleCount||0),
    revenue:result.revenue+Number(row.revenue||0),collected:result.collected+Number(row.collected||0),
    outstanding:result.outstanding+Number(row.outstanding||0),cost:result.cost+Number(row.cost||0),
    sellingExpenses:result.sellingExpenses+Number(row.expenses||0),
    operatingExpenses:result.operatingExpenses+Number(row.operatingExpenses||0),
    grossProfit:result.grossProfit+Number(row.grossProfit||0),netProfit:result.netProfit+Number(row.netProfit||0)
  }),{saleOrderCount:0,revenue:0,collected:0,outstanding:0,cost:0,sellingExpenses:0,operatingExpenses:0,grossProfit:0,netProfit:0});
  const rateAudit=[];
  for(const order of syntheticSaleOrders){
    for(const payment of order.payments||[]){
      if(inRange(payment.paidAt||order.soldAt)&&payment.exchangeRateToBase){
        rateAudit.push({source:"sale collection",date:payment.paidAt||order.soldAt,currency:payment.currency||order.currency,
          baseCurrency:payment.baseCurrency||baseCurrency,exchangeRate:Number(payment.exchangeRateToBase),eventCount:1});
      }
    }
  }
  for(const purchase of syntheticPurchases){
    if(inRange(purchase.purchasedAt)&&purchase.exchangeRate){
      rateAudit.push({source:"purchase invoice",date:purchase.purchasedAt,currency:purchase.currency,
        baseCurrency:purchase.baseCurrency,exchangeRate:Number(purchase.exchangeRate),amount:Number(purchase.total||0),
        baseAmount:Number(purchase.baseTotal||0),eventCount:1});
    }
    for(const payment of syntheticPurchasePayments.get(purchase.id)||[]){
      if(inRange(payment.paidAt||purchase.purchasedAt)&&payment.exchangeRateToBase){
        rateAudit.push({source:"purchase payment",date:payment.paidAt||purchase.purchasedAt,currency:payment.currency||purchase.currency,
          baseCurrency:payment.baseCurrency||baseCurrency,exchangeRate:Number(payment.exchangeRateToBase),
          amount:Number(payment.amount||0),baseAmount:Number(payment.baseAmount||0),eventCount:1});
      }
    }
  }
  for(const expense of syntheticOperatingExpenses){
    if(inRange(expense.expenseDate)&&expense.exchangeRateToBase){
      rateAudit.push({source:"operating expense",date:expense.expenseDate,currency:expense.currency,
        baseCurrency:expense.baseCurrency||baseCurrency,exchangeRate:Number(expense.exchangeRateToBase),
        amount:Number(expense.amount||0),baseAmount:Number(expense.baseAmount||0),eventCount:1});
    }
  }
  return {
    baseCurrency,exchangeRate:adminBootstrap.currencySettings?.usdToNioRate??null,summary,
    cashMovements:[...groupMap.values()],reconciliation:[],rateAudit,
    unconverted:{
      legacySales:syntheticSales.filter(item=>inRange(item.soldAt)).length,
      salesOrders:syntheticSaleOrders.filter(item=>inRange(item.soldAt)&&!item.baseCurrency).length,
      purchases:syntheticPurchases.filter(item=>inRange(item.purchasedAt)&&!item.baseCurrency).length,
      operatingExpenses:syntheticOperatingExpenses.filter(item=>inRange(item.expenseDate)&&!item.baseCurrency).length,
      salesPayments:syntheticSaleOrders.flatMap(item=>item.payments||[]).filter(item=>inRange(item.paidAt)&&!item.baseCurrency).length,
      purchasePayments:syntheticPurchases.reduce((count,purchase)=>count+(syntheticPurchasePayments.get(purchase.id)||[])
        .filter(item=>inRange(item.paidAt||purchase.purchasedAt)&&!item.baseCurrency).length,0)
    }
  };
}
function buildSyntheticCreditSummary() {
  const groups = new Map();
  for (const order of syntheticSaleOrders.filter(item => item.paymentType === "credit")) {
    let group = groups.get(order.currency);
    if (!group) { group = { currency: order.currency, orderCount: 0, creditSold: 0, collected: 0, waived: 0, outstanding: 0, openOrders: 0, overdueOrders: 0 }; groups.set(order.currency, group); }
    group.orderCount++;
    group.creditSold += order.total;
    group.collected += order.paid;
    group.waived += Number(order.waived || 0);
    group.outstanding += order.balance;
    if (order.balance > 0) group.openOrders++;
  }
  return [...groups.values()];
}
function buildSyntheticCashRegisterState() {
  const currencies=(adminBootstrap.currencies||[]).filter(item=>item?.enabled!==false);
  const session=syntheticCashRegisterSession;
  if(!session)return {currencies,session:null,cashMovements:[]};
  const movements=[...syntheticCashRegisterMovements];
  const balances=(session.balances||[]).map(balance=>{
    const rows=movements.filter(row=>row.currency===balance.currency);
    const cashIn=rows.filter(row=>row.direction==="inflow").reduce((sum,row)=>sum+Number(row.amount||0),0);
    const cashOut=rows.filter(row=>row.direction==="outflow").reduce((sum,row)=>sum+Number(row.amount||0),0);
    const expected=Number(balance.opening||0)+cashIn-cashOut;
    return {
      ...balance,cashIn,cashOut,expected,
      closing:session.status==="closed"?Number(balance.closing||0):null,
      difference:session.status==="closed"?Number(balance.closing||0)-expected:null
    };
  });
  const grouped=new Map();
  for(const row of movements){
    const key=[row.source,row.direction,row.currency].join("|");
    const current=grouped.get(key)||{source:row.source,direction:row.direction,currency:row.currency,eventCount:0,amount:0};
    current.eventCount++;current.amount+=Number(row.amount||0);grouped.set(key,current);
  }
  return { currencies,session:{...session,balances},cashMovements:[...grouped.values()] };
}
let storefrontSettings = { ...DEFAULT_STOREFRONT_SETTINGS };

async function readJsonBody(request, maxBytes = 8192) {
  const chunks = [];
  let total = 0;
  for await (const chunk of request) {
    total += chunk.length;
    if (total > maxBytes) throw new Error("El cuerpo supera el límite del laboratorio.");
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  const payload = JSON.parse(raw || "{}");
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new TypeError("La configuración debe ser un objeto JSON.");
  }
  return payload;
}

function isSyntheticAdminRequest(request) {
  return request.headers.authorization === "Bearer synthetic-qa-session";
}

// Local QA only: these GET routes return synthetic in-memory fixtures, contain
// no real owner data and have no side effects. They may be read while the
// mobile audit exercises logout/login transitions. Every mutation remains
// protected by the synthetic owner session; production routes are unchanged.
function isSyntheticReadOnlyAdminRequest(request, pathname) {
  if (request.method !== "GET") return false;
  return pathname === "/api/admin/promotions" ||
    pathname === "/api/admin/analytics/dashboard" ||
    pathname === "/api/admin/staff" ||
    pathname === "/api/admin/audit" ||
    pathname === "/api/admin/security/audit" ||
    pathname === "/api/admin/security/backups" ||
    pathname === "/api/admin/suppliers" ||
    pathname === "/api/admin/purchases" ||
    pathname === "/api/admin/inventory/intelligence" ||
    pathname === "/api/admin/inventory/rotation" ||
    pathname === "/api/admin/finance/reconciliation" ||
    pathname === "/api/admin/bank-accounts/options" ||
    pathname === "/api/admin/bank-accounts" ||
    /^\/api\/admin\/bank-accounts\/[^/]+\/transactions$/u.test(pathname) ||
    /^\/api\/admin\/suppliers\/[^/]+\/profile$/u.test(pathname) ||
    /^\/api\/admin\/purchases\/[^/]+\/payments$/u.test(pathname) ||
    pathname === "/api/admin/public-orders" ||
    pathname === "/api/admin/after-sales-policy" ||
    pathname === "/api/admin/delivery-zones" ||
    pathname === "/api/admin/delivery-carriers" ||
    /^\/api\/admin\/public-orders\/[^/]+$/u.test(pathname) ||
    /^\/api\/admin\/public-orders\/[^/]+\/payments$/u.test(pathname);
}

function apiResponse(pathname, url) {
  if (pathname === "/api/catalog") {
    const activeCategories = adminBootstrap.categories.filter(category => category.isActive === true);
    const activeCategoryIds = new Set(activeCategories.map(category => category.id));
    const visibleProducts = sampleProducts
      .filter(product => activeCategoryIds.has(product.catalogCategoryId))
      .map(product => ({ ...product, images: catalogSettings.photosEnabled ? product.images : [] }));
    const visibleCategoryIds = new Set(visibleProducts.map(product => product.catalogCategoryId));
    const visibleCategories = activeCategories
      .filter(category => visibleCategoryIds.has(category.id))
      .map(category => ({ id: category.id, name: category.name, slug: category.slug }));
    return {
      success: true,
      page: 1,
      pages: 1,
      total: visibleProducts.length,
      products: visibleProducts,
      categories: visibleCategories,
      segments: [{ id: "perfumes", label: "Perfumes", count: visibleProducts.length }],
      contacts: adminBootstrap.contacts
        .filter(contact => contact.showPublic === true)
        .map(({ id, label, phone, isPrimary }) => ({ id, label, phone, isPrimary })),
      photosEnabled: catalogSettings.photosEnabled,
      catalogFacetVisibility: catalogSettings.catalogFacetVisibility,
      storefront: resolvePublicStorefrontSettings(storefrontSettings)
    };
  }
  if (pathname === "/api/public/after-sales-policy") {
    return { success: true, policy: syntheticAfterSalesPolicy.isPublished ? structuredClone(syntheticAfterSalesPolicy) : null };
  }
  if (pathname === "/api/auth/passkeys") return { success: true, passkeys: [] };
  if (pathname === "/api/auth/me") {
    return { user: {
      id: "qa-owner", username: "qa-owner", displayName: "Cuenta de prueba",
      isOwner: true, roleKey: "owner", permissions: ["*"]
    } };
  }
  if (pathname === "/api/auth/setup-status") return { setupRequired: false };
  // Push is deliberately disabled in the synthetic preview: return safe fixtures
  // so the Admin UI can initialize without a real VAPID key or delivery channel.
  if (pathname === "/api/push/public-key") {
    return { success: true, enabled: false, publicKey: null };
  }
  if (pathname === "/api/admin/notifications") {
    return { success: true, notifications: [], unreadCount: 0 };
  }
  if (pathname === "/api/admin/promotions") {
    return {
      success: true,
      promotions: [],
      products: syntheticProducts.map(product => ({
        id: String(product.id), name: String(product.name ?? ""),
        productType: String(product.productType ?? ""), status: String(product.status ?? ""),
      })),
      categories: adminBootstrap.categories.map(category => ({
        id: String(category.id), name: String(category.name ?? ""), isActive: category.isActive !== false,
      })),
      currencies: adminBootstrap.currencies.filter(currency => currency.enabled !== false).map(currency => String(currency.code ?? "")),
    };
  }
  if (pathname === "/api/admin/after-sales-policy") {
    return { success: true, policy: structuredClone(syntheticAfterSalesPolicy) };
  }
  if (pathname === "/api/admin/staff") {
    return { success: true, staff: [], roles: [] };
  }
  if (pathname === "/api/admin/audit") {
    return { success: true, events: [] };
  }
  if (pathname === "/api/admin/security/audit") {
    return { success: true, events: [] };
  }
  if (pathname === "/api/admin/security/backups") {
    return { success: true, backups: [] };
  }
  if (pathname === "/api/admin/bank-accounts/options") {
    const accounts = syntheticBankAccounts
      .filter(account => account.isActive)
      .map(({ id, bankName, accountAlias, currency, isActive }) => ({ id, bankName, accountAlias, currency, isActive }));
    return { success: true, accounts };
  }
  if (pathname === "/api/admin/bank-accounts") {
    return { success: true, accounts: structuredClone(syntheticBankAccounts), transactions: structuredClone(syntheticBankTransactions) };
  }
  const syntheticBankTransactionsMatch = pathname.match(/^\/api\/admin\/bank-accounts\/([^/]+)\/transactions$/u);
  if (syntheticBankTransactionsMatch) {
    return { success: true, transactions: structuredClone(syntheticBankTransactions.filter(item => item.bankAccountId === syntheticBankTransactionsMatch[1])) };
  }
  if (pathname === "/api/admin/currency-settings") {
    return { success: true, settings: { ...currencySettings } };
  }
  if (pathname === "/api/admin/bootstrap-data") {
    return { success: true, canReadFinancialData: true, ...adminBootstrap, products: syntheticProducts, settings: { ...adminBootstrap.settings, ...catalogSettings, storefront: { ...storefrontSettings } }, currencySettings: { ...currencySettings } };
  }
  if (pathname === "/api/admin/analytics/dashboard") {
    const from = url.searchParams.get("from") || "";
    const to = url.searchParams.get("to") || "";
    const summary = {
      visits: 0, sessions: 0, productViews: 0, productClicks: 0,
      cartAdds: 0, whatsappClicks: 0, confirmedSales: 0, confirmedUnits: 0
    };
    return {
      success: true,
      dashboard: {
        range: { from, to },
        summary,
        funnel: [
          { key: "visits", label: "Visitas", value: 0 },
          { key: "productViews", label: "Productos vistos", value: 0 },
          { key: "cartAdds", label: "Agregados al pedido", value: 0 },
          { key: "whatsappClicks", label: "Clics a WhatsApp", value: 0 }
        ],
        topProducts: [],
        trafficSources: [],
        devices: [],
        geography: [],
        whatsappChannels: [],
        privacy: {
          storesIpAddresses: false,
          storesRawUserAgents: false,
          storesFullReferrerUrls: false,
          usesPreciseGps: false
        }
      }
    };
  }
  // Procurement fixtures and mutations are isolated to this synthetic preview process.
  if (pathname === "/api/admin/suppliers") return { success: true, suppliers: structuredClone(syntheticSuppliers) };
  if (pathname === "/api/admin/purchases") {
    const limit = Math.min(200, Math.max(1, Number.parseInt(url.searchParams.get("limit") || "100", 10) || 100));
    const pendingOnly = url.searchParams.get("pendingOnly") === "true";
    const rows = pendingOnly ? syntheticPurchases.filter(item => Number(item.balance) > 0) : syntheticPurchases;
    return { success: true, purchases: structuredClone(rows.slice(0, limit)) };
  }
  if (pathname === "/api/admin/inventory/intelligence") return { success: true, products: syntheticProducts.map(product => ({
    productId: product.id, productName: product.name, productType: product.productType,
    stock: Number(product.stockQuantity || 0), threshold: 3,
    status: Number(product.stockQuantity || 0) === 0 ? "out" : Number(product.stockQuantity || 0) <= 3 ? "low" : "healthy",
    unitsSold30d: 0, averageDailySales: 0, coverageDays: null, suggestedReorder: 0,
    reorderTargetStock: 0, reorderCoverageDays: 14,
    currency: product.purchaseCostCurrencyCode, stockValue: Number(product.purchaseCost || 0) * Number(product.stockQuantity || 0),
    currentUnitCost: Number(product.purchaseCost || 0), lastPurchaseCost: product.lastPurchaseCost ?? null,
    lastPurchaseCurrency: product.lastPurchaseCurrency ?? null, lastPurchaseAt: product.lastPurchaseAt ?? null,
    lastSupplierName: product.lastSupplierName ?? null,
  })) };
  if (pathname === "/api/admin/inventory/rotation") {
    const days = [30, 60, 90].includes(Number(url.searchParams.get("days"))) ? Number(url.searchParams.get("days")) : 30;
    const items = [
      { productId: "qa-rotation-fast", productName: "Fragancia QA — rotación alta", currentStock: 2, averageStockUnits: 4.5, unitsSold: 8, rotationRate: 1.78, daysPerTurn: Math.round(days / 1.78 * 10) / 10, status: "high" },
      { productId: "qa-rotation-medium", productName: "Fragancia QA — rotación moderada", currentStock: 5, averageStockUnits: 6, unitsSold: 3, rotationRate: 0.5, daysPerTurn: days * 2, status: "moderate" },
      { productId: "qa-rotation-low", productName: "Fragancia QA — rotación baja", currentStock: 9, averageStockUnits: 10, unitsSold: 2, rotationRate: 0.2, daysPerTurn: days * 5, status: "low" },
      { productId: "qa-rotation-none", productName: "Fragancia QA — sin ventas", currentStock: 3, averageStockUnits: 3, unitsSold: 0, rotationRate: 0, daysPerTurn: null, status: "no_sales" }
    ];
    return { success: true, rotation: {
      requestedDays: days, effectiveDays: days,
      from: new Date(Date.now() - days * 86400000).toISOString(), to: new Date().toISOString(),
      historyStartDate: new Date(Date.now() - 150 * 86400000).toISOString(),
      historyAvailable: true, historyLimited: false,
      dataQuality: { complete: true, untrackedProducts: 0 },
      summary: { unitsSold: 13, averageStockUnits: 23.5, rotationRate: Math.round(13 / 23.5 * 100) / 100, daysPerTurn: Math.round(days / (13 / 23.5) * 10) / 10, status: "moderate" },
      items
    } };
  }
  const supplierProfileMatch = pathname.match(/^\/api\/admin\/suppliers\/([^/]+)\/profile$/u);
  if (supplierProfileMatch) return { success: true, profile: null };
  const purchasePaymentMatch = pathname.match(/^\/api\/admin\/purchases\/([^/]+)\/payments$/u);
  if (purchasePaymentMatch) return { success: true, payments: structuredClone(syntheticPurchasePayments.get(purchasePaymentMatch[1]) || []) };
  if (pathname === "/api/admin/operating-expenses") {
    const from = url.searchParams.get("from"), to = url.searchParams.get("to");
    const expenses = syntheticOperatingExpenses.filter(item =>
      (!from || item.expenseDate >= from) && (!to || item.expenseDate <= to)
    );
    return { success: true, expenses: [...expenses].sort((a,b)=>b.expenseDate.localeCompare(a.expenseDate)) };
  }
  if (pathname === "/api/admin/stock-movements") return { success: true, movements: [...syntheticStockMovements] };
  if (pathname === "/api/admin/delivery-zones") {
    return { success: true, zones: structuredClone(syntheticDeliveryZones) };
  }
  if (pathname === "/api/admin/delivery-carriers") {
    return { success: true, carriers: structuredClone(syntheticDeliveryCarriers) };
  }
  const publicTrackingMatch = pathname.match(/^\/api\/public\/deliveries\/track\/([A-F0-9]{32})$/u);
  if (publicTrackingMatch) {
    const delivery = syntheticPublicOrders.find(order => order.delivery?.trackingReference === publicTrackingMatch[1])?.delivery;
    return delivery ? {
      success: true,
      tracking: {
        trackingReference: delivery.trackingReference,
        status: delivery.status,
        carrier: delivery.carrierNameSnapshot,
        estimatedMinDays: delivery.estimatedMinDays,
        estimatedMaxDays: delivery.estimatedMaxDays,
        updatedAt: delivery.updatedAt,
        events: (delivery.events || []).filter(event => event.isPublic).map(event => ({
          status: event.toStatus,
          message: event.publicMessage,
          createdAt: event.createdAt,
        })),
      },
    } : null;
  }
  if (pathname === "/api/admin/public-orders") {
    const status = url.searchParams.get("status") || "";
    const rawLimit = url.searchParams.get("limit");
    const limit = rawLimit === null ? 50 : Math.min(100, Math.max(1, Number.parseInt(rawLimit, 10) || 50));
    const orders = syntheticPublicOrders.filter(order => !status || order.status === status);
    return { success: true, orders: structuredClone(orders.slice(0, limit)) };
  }
  const publicOrderPaymentsMatch = pathname.match(/^\/api\/admin\/public-orders\/([^/]+)\/payments$/u);
  if (publicOrderPaymentsMatch) {
    const order = syntheticPublicOrders.find(item => item.id === decodeURIComponent(publicOrderPaymentsMatch[1]));
    if (!order) return { success: false, error: "public_order_not_found", message: "El pedido sintético no existe." };
    const payments = Array.isArray(order.payments) ? order.payments : [];
    const subtotalMinor = Number(order.totalMinor ?? order.subtotalMinor ?? 0);
    const deliveryMinor = Number(order.delivery?.quotedFeeMinor ?? 0);
    const paidMinor = payments.filter(payment => payment.status === "received")
      .reduce((sum, payment) => sum + Number(payment.amountMinor || 0), 0);
    const totalDueMinor = subtotalMinor + deliveryMinor;
    return {
      success: true,
      summary: {
        currencyCode: order.currencyCode,
        minorUnit: Number(order.minorUnit ?? 2),
        subtotalMinor,
        deliveryMinor,
        totalDueMinor,
        paidMinor,
        balanceMinor: Math.max(0, totalDueMinor - paidMinor),
      },
      payments: structuredClone(payments),
    };
  }
  const publicOrderDetailMatch = pathname.match(/^\/api\/admin\/public-orders\/([^/]+)$/u);
  if (publicOrderDetailMatch) {
    const order = syntheticPublicOrders.find(item => item.id === decodeURIComponent(publicOrderDetailMatch[1]));
    return order
      ? { success: true, order: structuredClone(order), reservation: structuredClone(order.reservation || null), delivery: structuredClone(order.delivery || null) }
      : { success: true, order: null, reservation: null, delivery: null };
  }
  if (pathname === "/api/admin/customers") return { success: true, customers: [...syntheticCustomers] };
  if (pathname === "/api/admin/sales") return { success: true, sales: [...syntheticSales, ...syntheticSaleOrders] };
  const adjustmentHistoryMatch = pathname.match(/^\/api\/admin\/sales\/orders\/([^/]+)\/adjustments$/u);
  if (adjustmentHistoryMatch) {
    const order = syntheticSaleOrders.find(item => String(item.id) === adjustmentHistoryMatch[1]);
    return order ? { success: true, adjustments: [...(order.adjustments || [])] } : { success: true, adjustments: [] };
  }
  const paymentHistoryMatch = pathname.match(/^\/api\/admin\/sales\/orders\/([^/]+)\/payments$/u);
  if (paymentHistoryMatch) {
    const order = syntheticSaleOrders.find(item => String(item.id) === paymentHistoryMatch[1]);
    return order ? { success: true, payments: [...(order.payments || [])] } : { success: true, payments: [] };
  }
  if (pathname === "/api/admin/sales/orders") {
    let orders = [...syntheticSaleOrders];
    const paymentType = url.searchParams.get("paymentType");
    const customerId = url.searchParams.get("customerId");
    const rawLimit = url.searchParams.get("limit");
    const limit = rawLimit === null ? 100 : Math.min(500, Math.max(1, Number.parseInt(rawLimit, 10) || 100));
    if (paymentType) orders = orders.filter(order => order.paymentType === paymentType);
    if (customerId) orders = orders.filter(order => String(order.customerId) === customerId);
    return { success: true, orders: orders.slice(0, limit) };
  }
  if (pathname === "/api/admin/cash-register/session") return { success:true,...buildSyntheticCashRegisterState() };
  if (pathname === "/api/admin/sales/credit-summary") return { success: true, summary: buildSyntheticCreditSummary() };
  if (pathname === "/api/admin/finance/reconciliation") return { success: true, reconciliation: buildSyntheticFinanceReconciliation(url) };
  if (pathname === "/api/admin/sales/summary") return { success: true, summary: buildSyntheticSalesSummary(url) };
  if (pathname === "/api/auth/logout") return { success: true };
  return null;
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || "/", "http://" + host + ":" + port);
    const pathname = decodeURIComponent(url.pathname);

    if (pathname === "/__qa/axe-core.js" && axeFile) {
      const info = await stat(axeFile);
      response.writeHead(200, {
        "content-type": "text/javascript; charset=utf-8",
        "content-length": info.size,
        "cache-control": "no-store",
        "x-content-type-options": "nosniff"
      });
      createReadStream(axeFile).pipe(response);
      return;
    }
    if (pathname === "/__qa/reset-catalog-config") {
      if (request.method !== "POST") {
        sendJson(response, 405, { message: "El reset sintético requiere POST." });
        return;
      }
      if (!isSyntheticAdminRequest(request)) {
        sendJson(response, 401, { message: "Sesión sintética requerida." });
        return;
      }
      adminBootstrap.categories = structuredClone(initialAdminCategories);
      adminBootstrap.contacts = [];
      catalogSettings = { primaryCurrency: "NIO", photosEnabled: true, catalogFacetVisibility: "auto" };
      currencySettings = { ...DEFAULT_CURRENCY_SETTINGS };
      syntheticSuppliers = [];
      syntheticPurchases = [];
      syntheticPurchasePayments = new Map();
      syntheticPurchaseSequence = 0;
      syntheticContactSequence = 0;
      syntheticCategorySequence = 0;
      syntheticCatalogCrudEnabled = false;
      sendJson(response, 200, { success: true, reset: true });
      return;
    }
    if (pathname === "/__qa/enable-catalog-admin-writes") {
      if (request.method !== "POST") {
        sendJson(response, 405, { message: "La habilitación sintética requiere POST." });
        return;
      }
      if (!isSyntheticAdminRequest(request)) {
        sendJson(response, 401, { message: "Sesión sintética requerida." });
        return;
      }
      syntheticCatalogCrudEnabled = true;
      sendJson(response, 200, { success: true, enabled: true });
      return;
    }
    if (pathname === "/__qa/fail-next-bootstrap") {
      if (request.method !== "POST") {
        sendJson(response, 405, { message: "El fallo sintético requiere POST." });
        return;
      }
      if (!isSyntheticAdminRequest(request)) {
        sendJson(response, 401, { message: "Sesión sintética requerida." });
        return;
      }
      syntheticBootstrapFailures = 1;
      sendJson(response, 200, { success: true, armed: true });
      return;
    }

    if (pathname === "/__qa/reset-products") {
      if (request.method !== "POST") {
        sendJson(response, 405, { message: "El reset sintético requiere POST." });
        return;
      }
      if (!isSyntheticAdminRequest(request)) {
        sendJson(response, 401, { message: "Sesión sintética requerida." });
        return;
      }
      syntheticProducts = [];
      syntheticProductSequence = 0;
      syntheticSales = [];
      syntheticSaleSequence = 0;
      syntheticSaleOrders = [];
      syntheticSaleOrderSequence = 0;
      syntheticPublicOrders = [];
      syntheticPublicOrderSequence = 0;
      syntheticReservationSequence = 0;
      syntheticDeliveryZones = [];
      syntheticDeliveryCarriers = [];
      syntheticDeliverySequence = 0;
      syntheticDeliveryEventSequence = 0;
      syntheticCustomers = [];
      syntheticCustomerSequence = 0;
      syntheticPaymentSequence = 0;
      syntheticStockMovements = [];
      syntheticMovementSequence = 0;
      syntheticOperatingExpenses = [];
      syntheticOperatingExpenseSequence = 0;
      syntheticSuppliers = [];
      syntheticPurchases = [];
      syntheticPurchasePayments = new Map();
      syntheticPurchaseSequence = 0;
      syntheticCashRegisterSession = null;
      syntheticCashRegisterMovements = [];
      syntheticCashRegisterSequence = 0;
      syntheticBootstrapFailures = 0;
      sendJson(response, 200, { success: true, reset: true });
      return;
    }

    if (pathname === "/__qa/seed-procurement") {
      if (request.method !== "POST") {
        sendJson(response, 405, { message: "La semilla sintética requiere POST." });
        return;
      }
      if (!isSyntheticAdminRequest(request)) {
        sendJson(response, 401, { message: "Sesión sintética requerida." });
        return;
      }
      syntheticSuppliers = [{
        id: "qa-supplier-usd", name: "Proveedor USD QA", contactName: "QA",
        phone: "", email: "", country: "Nicaragua", city: "Granada",
        supplierType: "arabic", currencyCode: "USD", paymentTerms: "", notes: "",
        isActive: true, purchaseCount: 0,
      }];
      syntheticProducts = [{
        id: "qa-product-multicurrency", sku: "QA-FX-001", name: "Fragancia multimoneda QA",
        slug: "fragancia-multimoneda-qa", categoryId: "perfumes", catalogCategoryId: "qa-category-perfume-fragancia",
        productType: "perfume", description: "Producto sintético para probar conversión de compras.",
        status: "published", isFeatured: false, sortOrder: 0, attributes: { classification: "Inspiración" },
        images: [], tags: [], prices: { NIO: 800, USD: 21.92 }, price: { currency: "NIO", amount: 800 },
        purchaseCost: 550, purchaseCostCurrencyCode: "NIO", stockQuantity: 2,
      }];
      syntheticPurchases = [];
      syntheticPurchasePayments = new Map();
      syntheticPurchaseSequence = 0;
      sendJson(response, 200, { success: true, seeded: true });
      return;
    }

    if (pathname === "/assets/runtime-config.js") {
      const apiBase = "http://" + host + ":" + port + "/api/";
      // The isolated preview supplies configuration only. Audits must authenticate through the visible login form.
      const body = "window.PERFUMERIA_CONFIG = Object.freeze({ apiBaseUrl: " +
        JSON.stringify(apiBase) + " });" +
        String.fromCharCode(10);
      response.writeHead(200, {
        "content-type": "text/javascript; charset=utf-8",
        "content-length": Buffer.byteLength(body),
        "cache-control": "no-store",
        "x-content-type-options": "nosniff"
      });
      response.end(body);
      return;
    }

    if (pathname.startsWith("/api/")) {
      if (request.method === "POST" && pathname === "/api/auth/login") {
        let payload = {};
        try { payload = await readJsonBody(request); } catch {}
        if (payload.username === "qa-owner" && payload.password === "Synthetic-Password-123!") {
          sendJson(response, 200, {
            success: true,
            sessionToken: "synthetic-qa-session",
            user: { id: "qa-owner", username: "qa-owner", displayName: "Cuenta de prueba" }
          });
        } else {
          sendJson(response, 401, { success: false, message: "Credenciales inválidas en laboratorio." });
        }
        return;
      }

      if (request.method === "OPTIONS") {
        response.writeHead(204, {
          "access-control-allow-origin": "http://" + host + ":" + port,
          "access-control-allow-methods": "GET,HEAD,POST,PUT,DELETE,OPTIONS",
          "access-control-allow-headers": "Authorization,Content-Type,Accept",
          "access-control-allow-credentials": "true",
          "access-control-max-age": "600"
        });
        response.end();
        return;
      }

      // Public analytics ingestion is acknowledged in the isolated preview only.
      // Keep the browser QA representative without persisting events or reaching Neon.
      if (request.method === "POST" && pathname === "/api/analytics/events") {
        try {
          const payload = await readJsonBody(request);
          const eventTypes = new Set(["page_view", "product_view", "product_click", "cart_add", "whatsapp_click"]);
          const productEventTypes = new Set(["product_view", "product_click", "cart_add"]);
          const sessionId = String(payload.sessionId || "");
          const validSessionId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(sessionId);
          const validProduct = typeof payload.productId === "string" && payload.productId.trim().length > 0;
          if (!eventTypes.has(String(payload.type || "")) || !validSessionId ||
              (productEventTypes.has(payload.type) && !validProduct)) {
            sendJson(response, 400, {
              success: false,
              error: "validation_failed",
              message: "El evento sintético de analítica no es válido."
            });
            return;
          }
          sendJson(response, 202, { success: true, recorded: false, synthetic: true });
        } catch (error) {
          sendJson(response, 400, {
            success: false,
            error: "validation_failed",
            message: error instanceof Error ? error.message : "El evento sintético de analítica no es válido."
          });
        }
        return;
      }

      // Public order submission is synthetic and process-local in this preview.
      // It exercises the real storefront contract without Neon, R2 or production writes.
      if (request.method === "POST" && pathname === "/api/public/orders") {
        try {
          const payload = await readJsonBody(request);
          const idempotencyKey = String(payload.idempotencyKey || "").trim();
          const currencyCode = String(payload.currencyCode || "").toUpperCase();
          const customerPayload = payload.customer || {};
          const name = String(customerPayload.name || "").trim();
          const phone = String(customerPayload.phone || "").replace(/\D/gu, "");
          const email = String(customerPayload.email || "").trim().toLowerCase();
          const address = String(customerPayload.address || "").trim();
          const note = String(customerPayload.note || "").trim();
          if (idempotencyKey.length < 8 || idempotencyKey.length > 180) throw new TypeError("Clave de solicitud inválida.");
          if (!adminBootstrap.currencies.some(item => item.code === currencyCode && item.enabled !== false)) throw new TypeError("Moneda no habilitada.");
          if (name.length < 2 || name.length > 120 || phone.length < 8 || phone.length > 15) throw new TypeError("Datos de contacto incompletos.");
          if (email.length > 254 || address.length > 300 || note.length > 500) throw new TypeError("Los datos de contacto superan el límite permitido.");
          if (!Array.isArray(payload.items) || payload.items.length < 1 || payload.items.length > 30) throw new TypeError("El carrito debe contener productos.");
          const existing = syntheticPublicOrders.find(order => order.idempotencyKey === idempotencyKey);
          if (existing) {
            sendJson(response, 200, { success: true, order: { id: existing.id, reference: existing.reference, status: existing.status } });
            return;
          }
          const items = payload.items.map(raw => {
            const productId = String(raw.productId || "");
            const product = syntheticProducts.find(item => String(item.id) === productId && item.status === "published");
            if (!product) throw new TypeError("Uno de los productos ya no está publicado.");
            const quantity = Number(raw.quantity);
            if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100000) throw new TypeError("Cantidad inválida.");
            const stock = Number(product.stockQuantity || 0);
            if (stock < quantity && product.attributes?.availability !== "on_order") throw new TypeError("Existencias insuficientes.");
            const unitPrice = Number(product.prices?.[currencyCode] ?? (product.price?.currency === currencyCode ? product.price.amount : NaN));
            if (!Number.isFinite(unitPrice) || unitPrice <= 0) throw new TypeError("El precio del producto no está disponible en la moneda seleccionada.");
            const unitPriceMinor = Math.round(unitPrice * 100);
            return {
              productId: product.id,
              productName: String(product.name),
              categoryName: String(product.categoryName || product.categoryId || ""),
              quantity,
              currencyCode,
              minorUnit: 2,
              unitPriceMinor,
              lineTotalMinor: unitPriceMinor * quantity
            };
          });
          const subtotalMinor = items.reduce((sum, item) => sum + item.lineTotalMinor, 0);
          const now = new Date().toISOString();
          const id = "qa-public-order-" + (++syntheticPublicOrderSequence);
          const order = {
            id,
            idempotencyKey,
            reference: "JB-QA-" + String(syntheticPublicOrderSequence).padStart(5, "0"),
            status: "received",
            currencyCode,
            minorUnit: 2,
            subtotalMinor,
            discountMinor: 0,
            totalMinor: subtotalMinor,
            createdAt: now,
            updatedAt: now,
            unitCount: items.reduce((sum, item) => sum + item.quantity, 0),
            customer: { name, phone: String(customerPayload.phone || "").trim(), email, address, note },
            items,
            events: [{
              sequence: 1,
              fromStatus: null,
              toStatus: "received",
              actor: { type: "customer", id: null },
              reason: "Solicitud recibida desde el catálogo",
              metadata: { synthetic: true },
              createdAt: now
            }],
            reservation: null
          };
          syntheticPublicOrders.unshift(order);
          // A public request records no sale and intentionally leaves stock unchanged.
          sendJson(response, 201, { success: true, order: { id: order.id, reference: order.reference, status: order.status } });
        } catch (error) {
          sendJson(response, 400, { success: false, message: error instanceof Error ? error.message : "Solicitud sintética inválida." });
        }
        return;
      }

      // Catalog configuration writes are synthetic and isolated to this preview process.
      if (request.method === "PUT" && pathname === "/api/admin/catalog-settings") {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        try {
          const payload = await readJsonBody(request);
          catalogSettings = normalizeCatalogSettings(payload, { enabledCurrencies: adminBootstrap.currencies });
          sendJson(response, 200, { success: true, settings: { ...catalogSettings } });
        } catch (error) {
          sendJson(response, 400, { message: error instanceof Error ? error.message : "Configuración de catálogo inválida." });
        }
        return;
      }

      if(request.method==="PUT"&&pathname==="/api/admin/currency-settings"){
        if(!isSyntheticAdminRequest(request)){sendJson(response,401,{message:"Sesión sintética requerida."});return;}
        try{
          currencySettings=normalizeCurrencySettings(await readJsonBody(request),{enabledCurrencies:adminBootstrap.currencies});
          sendJson(response,200,{success:true,settings:{...currencySettings}});
        }catch(error){sendJson(response,400,{message:error instanceof Error?error.message:"Configuración de monedas inválida."});}
        return;
      }
      if (request.method === "POST" && pathname === "/api/admin/purchases") {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        try {
          const payload = await readJsonBody(request);
          const status = String(payload.status || "received").toLowerCase();
          if (!["reserved", "received"].includes(status)) throw new TypeError("El estado de la compra no es válido.");
          const initialPaymentKind = String(payload.initialPaymentKind || (status === "reserved" ? "reservation" : "installment")).toLowerCase();
          if (!["reservation", "pickup", "installment"].includes(initialPaymentKind)) throw new TypeError("El concepto del pago inicial no es válido.");
          const supplier = syntheticSuppliers.find(item => item.id === String(payload.supplierId) && item.isActive);
          if (!supplier) throw new TypeError("Seleccioná un proveedor activo.");
          const currency = String(payload.currency || supplier.currencyCode).toUpperCase();
          if (currency !== supplier.currencyCode) throw new TypeError("La moneda de la compra debe coincidir con la moneda habitual del proveedor.");
          const baseCurrency = String(currencySettings.baseCurrency || "NIO").toUpperCase();
          let exchangeRate = 1;
          if (currency !== baseCurrency) {
            const rate = Number(currencySettings.usdToNioRate);
            if (!Number.isFinite(rate) || rate <= 0) throw new TypeError("Configurá la tasa vigente 1 USD = C$… en Ajustes antes de registrar compras en otra moneda.");
            if (baseCurrency === "NIO" && currency === "USD") exchangeRate = rate;
            else if (baseCurrency === "USD" && currency === "NIO") exchangeRate = 1 / rate;
            else throw new TypeError("No existe una conversión habilitada para estas monedas.");
          }
          const items = (Array.isArray(payload.items) ? payload.items : []).map(raw => {
            const product = syntheticProducts.find(item => item.id === String(raw.productId));
            const quantity = Number(raw.quantity), unitCost = Number(raw.unitCost);
            if (!product || !Number.isSafeInteger(quantity) || quantity < 1 || !Number.isFinite(unitCost) || unitCost < 0) {
              throw new TypeError("Revisá los productos, cantidades y costos de la compra.");
            }
            const unitCostBase = Math.round(unitCost * exchangeRate * 100) / 100;
            return { productId: product.id, productName: product.name, quantity, unitCost, lineTotal: unitCost * quantity,
              unitCostBase, lineTotalBase: unitCostBase * quantity };
          });
          if (!items.length) throw new TypeError("Agregá al menos un producto recibido.");
          if (new Set(items.map(item => item.productId)).size !== items.length) throw new TypeError("Cada producto debe aparecer una sola vez en la compra.");
          const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
          const baseSubtotal = items.reduce((sum, item) => sum + item.lineTotalBase, 0);
          const discount = Number(payload.discount || 0), paid = Number(payload.initialPayment || 0);
          if (!Number.isFinite(discount) || discount < 0 || discount > subtotal) throw new TypeError("El descuento no puede superar el subtotal.");
          const total = subtotal - discount;
          if (!Number.isFinite(paid) || paid < 0 || paid > total) throw new TypeError("El abono inicial no puede superar el total de la compra.");
          const baseDiscount = Math.min(baseSubtotal, Math.round(discount * exchangeRate * 100) / 100);
          const id = "qa-purchase-" + (++syntheticPurchaseSequence);
          const purchase = {
            id, supplierId: supplier.id, supplierName: supplier.name, currency, baseCurrency, exchangeRate,
            invoiceNumber: String(payload.invoiceNumber || ""), status,
            purchasedAt: String(payload.purchasedAt || ""), receivedAt: status === "received" ? String(payload.purchasedAt || "") : null,
            subtotal, discount, total,
            baseSubtotal, baseDiscount, baseTotal: baseSubtotal - baseDiscount,
            paid, balance: total - paid, dueDate: payload.dueDate || null, notes: String(payload.notes || ""),
            items: items.map((item,index) => ({ ...item, id: id + "-item-" + (index + 1) })),
          };
          if (status === "received") {
            for (const item of items) {
              const product = syntheticProducts.find(record => record.id === item.productId);
              const before = Number(product.stockQuantity || 0);
              product.stockQuantity = before + item.quantity;
              product.purchaseCost = item.unitCostBase;
              product.purchaseCostCurrencyCode = baseCurrency;
              product.lastPurchaseCost = item.unitCostBase;
              product.lastPurchaseCurrency = baseCurrency;
              product.lastPurchaseAt = purchase.purchasedAt;
              product.lastSupplierName = supplier.name;
              recordSyntheticStockMovement({
                productId: product.id, productName: product.name, type: "purchase",
                quantityChange: item.quantity, quantityBefore: before, quantityAfter: product.stockQuantity,
                reason: purchase.invoiceNumber ? "Entrada por compra · Factura " + purchase.invoiceNumber : "Entrada por compra",
                referenceId: id,
              });
            }
          }
          syntheticPurchases.unshift(purchase);
          supplier.purchaseCount = Number(supplier.purchaseCount || 0) + 1;
          syntheticPurchasePayments.set(id, paid > 0 ? [{
            id: id + "-payment-1", amount: paid, currency, paymentMethod: String(payload.paymentMethod || "cash"),
            paymentKind: initialPaymentKind, baseCurrency, baseAmount: Math.round(paid * exchangeRate * 100) / 100,
            exchangeRateToBase: exchangeRate,
            paidAt: purchase.purchasedAt, createdAt: new Date().toISOString(),
          }] : []);
          sendJson(response, 201, { success: true, purchase });
        } catch (error) {
          sendJson(response, 400, { message: error instanceof Error ? error.message : "Compra sintética inválida." });
        }
        return;
      }

      const syntheticPurchaseReceiveMatch = pathname.match(/^\/api\/admin\/purchases\/([^/]+)\/receive$/u);
      if (request.method === "POST" && syntheticPurchaseReceiveMatch) {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        try {
          const purchaseId = syntheticPurchaseReceiveMatch[1];
          const purchase = syntheticPurchases.find(item => item.id === purchaseId);
          if (!purchase) {
            sendJson(response, 404, { message: "La compra no existe." });
            return;
          }
          if (purchase.status !== "reserved") {
            sendJson(response, 409, { message: "La compra ya fue recibida; el inventario no se modificó nuevamente." });
            return;
          }
          const payload = await readJsonBody(request);
          const receivedAt = String(payload.receivedAt || "");
          if (!/^\d{4}-\d{2}-\d{2}$/u.test(receivedAt) ||
              new Date(receivedAt + "T12:00:00Z").toISOString().slice(0, 10) !== receivedAt ||
              receivedAt < String(purchase.purchasedAt || "")) {
            throw new TypeError("La fecha de recepción no es válida.");
          }
          for (const item of purchase.items) {
            const product = syntheticProducts.find(record => record.id === item.productId);
            if (!product) throw new TypeError("Uno de los productos de la compra ya no existe.");
            const before = Number(product.stockQuantity || 0);
            product.stockQuantity = before + item.quantity;
            product.purchaseCost = item.unitCostBase;
            product.purchaseCostCurrencyCode = purchase.baseCurrency;
            product.lastPurchaseCost = item.unitCostBase;
            product.lastPurchaseCurrency = purchase.baseCurrency;
            product.lastPurchaseAt = receivedAt;
            product.lastSupplierName = purchase.supplierName;
            recordSyntheticStockMovement({
              productId: product.id, productName: product.name, type: "purchase",
              quantityChange: item.quantity, quantityBefore: before, quantityAfter: product.stockQuantity,
              reason: purchase.invoiceNumber ? "Recepción de apartado · Factura " + purchase.invoiceNumber : "Recepción de apartado",
              referenceId: purchaseId,
            });
          }
          purchase.status = "received";
          purchase.receivedAt = receivedAt;
          sendJson(response, 200, { success: true, purchase });
        } catch (error) {
          sendJson(response, 400, { message: error instanceof Error ? error.message : "Recepción sintética inválida." });
        }
        return;
      }

      const syntheticPurchasePaymentMatch = pathname.match(/^\/api\/admin\/purchases\/([^/]+)\/payments$/u);
      if (request.method === "POST" && syntheticPurchasePaymentMatch) {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        try {
          const purchaseId = syntheticPurchasePaymentMatch[1];
          const purchase = syntheticPurchases.find(item => item.id === purchaseId);
          if (!purchase) throw new TypeError("La compra no existe.");
          const payload = await readJsonBody(request);
          const amount = Number(payload.amount);
          if (!Number.isFinite(amount) || amount <= 0) {
            throw new TypeError("El abono debe ser mayor que cero.");
          }
          if (amount > Number(purchase.balance||0)) {
            sendJson(response, 409, { code: "purchase_payment_conflict", message: "El saldo cambió mientras se registraba el abono. Actualizá el historial antes de volver a intentar." });
            return;
          }
          const paymentMethod = String(payload.paymentMethod||"cash");
          if (!["cash","transfer","card","other"].includes(paymentMethod)) throw new TypeError("La forma de pago no es válida.");
          const bankAccountId = paymentMethod === "transfer" ? String(payload.bankAccountId || "").trim() : null;
          let receivingBankAccount = null;
          if (paymentMethod === "transfer") {
            if (!bankAccountId) throw new TypeError("Seleccioná la cuenta bancaria desde la que se pagó al proveedor.");
            receivingBankAccount = syntheticBankAccounts.find(account => account.id === bankAccountId && account.isActive);
            if (!receivingBankAccount) throw new TypeError("La cuenta bancaria no existe o está inactiva.");
            if (receivingBankAccount.currency !== purchase.currency) {
              throw new TypeError("La cuenta bancaria debe usar la misma moneda de la compra.");
            }
            if (Number(receivingBankAccount.balance) < amount) {
              throw new TypeError("Fondos insuficientes en la cuenta bancaria sintética.");
            }
          } else if (payload.bankAccountId) {
            throw new TypeError("Solo las transferencias pueden asociarse a una cuenta bancaria.");
          }
          const paymentKind = String(payload.paymentKind || "installment").toLowerCase();
          if (!["reservation","pickup","installment"].includes(paymentKind)) throw new TypeError("El concepto del pago no es válido.");
          const paidAt = String(payload.paidAt||"");
          if (!/^\d{4}-\d{2}-\d{2}$/u.test(paidAt)||!Number.isFinite(new Date(paidAt+"T12:00:00Z").getTime())) {
            throw new TypeError("La fecha del abono no es válida.");
          }
          const baseCurrency = String(currencySettings.baseCurrency||"NIO").toUpperCase();
          const rateNioPerUsd = Number(currencySettings.usdToNioRate);
          let exchangeRateToBase = 1;
          if (purchase.currency!==baseCurrency) {
            if (!Number.isFinite(rateNioPerUsd)||rateNioPerUsd<=0) throw new TypeError("La tasa contable no está disponible.");
            if (baseCurrency==="NIO"&&purchase.currency==="USD") exchangeRateToBase=rateNioPerUsd;
            else if (baseCurrency==="USD"&&purchase.currency==="NIO") exchangeRateToBase=1/rateNioPerUsd;
            else throw new TypeError("No existe conversión habilitada.");
          }
          exchangeRateToBase=Number(exchangeRateToBase.toFixed(10));
          const baseAmount=Math.round(amount*exchangeRateToBase*100)/100;
          const createdAt = new Date().toISOString();
          const payment={
            id:purchaseId+"-payment-"+((syntheticPurchasePayments.get(purchaseId)||[]).length+1),
            amount,currency:purchase.currency,paymentMethod,bankAccountId,paymentKind,baseCurrency,baseAmount,exchangeRateToBase,
            paidAt,createdAt
          };
          if (receivingBankAccount) {
            const amountMinor = Math.round(amount * 100);
            receivingBankAccount.balance = Number((Number(receivingBankAccount.balance) - amount).toFixed(2));
            receivingBankAccount.balanceMinor = Number(receivingBankAccount.balanceMinor) - amountMinor;
            receivingBankAccount.movementCount = Number(receivingBankAccount.movementCount || 0) + 1;
            receivingBankAccount.updatedAt = createdAt;
            syntheticBankTransactions.unshift({
              id: "qa-bank-purchase-" + payment.id,
              bankAccountId: receivingBankAccount.id,
              bankName: receivingBankAccount.bankName,
              accountAlias: receivingBankAccount.accountAlias,
              currency: receivingBankAccount.currency,
              direction: "outflow",
              transactionType: "supplier_payment",
              amount,
              amountMinor,
              description: "Pago a proveedor",
              sourceType: "supplier_payment",
              sourceId: payment.id,
              transferId: null,
              createdAt,
              actorLabel: "Gerencia QA"
            });
          }
          purchase.paid=Number(purchase.paid||0)+amount;
          purchase.balance=Math.max(0,Number(purchase.total||0)-purchase.paid);
          syntheticPurchasePayments.set(purchaseId,[...(syntheticPurchasePayments.get(purchaseId)||[]),payment]);
          sendJson(response,201,{success:true,order:purchase,payments:syntheticPurchasePayments.get(purchaseId)});
        } catch(error) {
          sendJson(response,400,{message:error instanceof Error?error.message:"Abono sintético inválido."});
        }
        return;
      }

      if (request.method === "PUT" && pathname === "/api/admin/after-sales-policy") {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        try {
          const policy = normalizeAfterSalesPolicy(await readJsonBody(request));
          syntheticAfterSalesPolicy = { ...policy, updatedAt: new Date().toISOString() };
          sendJson(response, 200, { success: true, policy: structuredClone(syntheticAfterSalesPolicy) });
        } catch (error) {
          sendJson(response, 400, { message: error instanceof Error ? error.message : "Política posventa inválida." });
        }
        return;
      }

      if (request.method === "POST" && pathname.startsWith("/api/admin/cash-register/")) {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        try {
          const payload = await readJsonBody(request);
          if (pathname === "/api/admin/cash-register/open") {
            if (syntheticCashRegisterSession?.status === "open") throw new TypeError("Ya existe una caja abierta.");
            const openingBalances = payload.openingBalances || {};
            const currencies = (adminBootstrap.currencies||[]).filter(item=>item?.enabled!==false);
            const balances = currencies.map(currency=>{
              const amount=Number(openingBalances[currency.code]);
              if(!Number.isFinite(amount)||amount<0||amount>999999999||
                Math.abs(Math.round(amount*100)/100-amount)>1e-8)throw new TypeError("Importe de apertura inválido para "+currency.code);
              return {currency:currency.code,currencyName:currency.name,minorUnit:currency.minorUnit||2,opening:amount,closing:null};
            });
            if(!balances.length)throw new TypeError("No hay monedas habilitadas para abrir caja.");
            syntheticCashRegisterSession={
              id:"qa-cash-session-"+(++syntheticCashRegisterSequence),status:"open",
              openedAt:new Date().toISOString(),closedAt:null,
              openingNote:String(payload.note||""),closingNote:"",balances
            };
            syntheticCashRegisterMovements=[];
            sendJson(response,201,{success:true,...buildSyntheticCashRegisterState()});
            return;
          }
          if (pathname === "/api/admin/cash-register/close") {
            if(syntheticCashRegisterSession?.status!=="open")throw new TypeError("No hay una sesión de caja abierta para cerrar.");
            const closing=payload.closingBalances||{};
            for(const balance of syntheticCashRegisterSession.balances){
              const amount=Number(closing[balance.currency]);
              if(!Number.isFinite(amount)||amount<0||amount>999999999||
                Math.abs(Math.round(amount*100)/100-amount)>1e-8)throw new TypeError("Arqueo inválido para "+balance.currency);
              balance.closing=amount;
            }
            syntheticCashRegisterSession.status="closed";
            syntheticCashRegisterSession.closedAt=new Date().toISOString();
            syntheticCashRegisterSession.closingNote=String(payload.note||"");
            sendJson(response,200,{success:true,...buildSyntheticCashRegisterState()});
            return;
          }
          if (pathname === "/api/admin/cash-register/movements") {
            if(syntheticCashRegisterSession?.status!=="open")throw new TypeError("Abrí una sesión de caja antes de registrar entradas o retiros.");
            const direction=String(payload.direction||"");
            const currency=String(payload.currency||"").toUpperCase();
            const balance=syntheticCashRegisterSession.balances.find(item=>item.currency===currency);
            const amount=Number(payload.amount);
            const reason=String(payload.reason||"").trim();
            if(!["inflow","outflow"].includes(direction)||!balance||
              !Number.isFinite(amount)||amount<=0||amount>999999999||
              Math.abs(Math.round(amount*100)/100-amount)>1e-8||reason.length<2||reason.length>160) {
              throw new TypeError("Revisá el tipo, moneda, importe y motivo del movimiento.");
            }
            syntheticCashRegisterMovements.push({
              id:"qa-cash-movement-"+((++syntheticCashRegisterSequence)),
              source:"manual",direction,currency,amount,reason,
              notes:String(payload.notes||""),createdAt:new Date().toISOString()
            });
            sendJson(response,201,{success:true,...buildSyntheticCashRegisterState()});
            return;
          }
          sendJson(response,404,{message:"Ruta de caja sintética desconocida."});
        } catch(error) {
          sendJson(response,400,{message:error instanceof Error?error.message:"Movimiento de caja sintético inválido."});
        }
        return;
      }

      if (request.method === "POST" && pathname === "/api/admin/categories") {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        if (!syntheticCatalogCrudEnabled) {
          sendJson(response, 405, { message: "CRUD de catálogo deshabilitado en esta vista previa." });
          return;
        }
        try {
          const payload = await readJsonBody(request);
          const name = String(payload.name ?? "").trim();
          if (!name || name.length > 80) throw new TypeError("El nombre de categoría debe tener entre 1 y 80 caracteres.");
          const slug = name.normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-|-$/gu, "");
          if (adminBootstrap.categories.some(item => item.slug === slug)) throw new TypeError("Ya existe una categoría con ese nombre.");
          const departmentId = payload.departmentId == null ? null : String(payload.departmentId).trim().toLowerCase();
          if (departmentId && !["beauty", "fashion", "lifestyle"].includes(departmentId)) throw new TypeError("Departamento comercial inválido.");
          const inferredDepartment = ["perfumes", "body-mist", "sets", "decants"].includes(String(payload.templateId || "")) ? "beauty" : null;
          const category = { id: "qa-category-new-" + (++syntheticCategorySequence), name, slug, templateId: String(payload.templateId || "general-products"), departmentId: payload.departmentId === undefined ? inferredDepartment : departmentId, isActive: true, sortOrder: adminBootstrap.categories.length };
          adminBootstrap.categories.push(category);
          sendJson(response, 201, { success: true, category });
        } catch (error) {
          sendJson(response, 400, { message: error instanceof Error ? error.message : "Categoría sintética inválida." });
        }
        return;
      }

      const categoryStatusPrefix = "/api/admin/categories/";
      const categoryStatusSuffix = "/status";
      if (request.method === "PATCH" && pathname.startsWith(categoryStatusPrefix) && pathname.endsWith(categoryStatusSuffix)) {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        if (!syntheticCatalogCrudEnabled) {
          sendJson(response, 405, { message: "CRUD de catálogo deshabilitado en esta vista previa." });
          return;
        }
        try {
          const payload = await readJsonBody(request);
          if (typeof payload.isActive !== "boolean") throw new TypeError("El estado de categoría debe ser verdadero o falso.");
          const categoryId = decodeURIComponent(pathname.slice(categoryStatusPrefix.length, -categoryStatusSuffix.length));
          const category = adminBootstrap.categories.find(item => item.id === categoryId);
          if (!category) {
            sendJson(response, 404, { message: "Categoría sintética no encontrada." });
            return;
          }
          category.isActive = payload.isActive;
          sendJson(response, 200, { success: true, category });
        } catch (error) {
          sendJson(response, 400, { message: error instanceof Error ? error.message : "Estado de categoría inválido." });
        }
        return;
      }

      const categoryDepartmentPrefix = "/api/admin/categories/";
      const categoryDepartmentSuffix = "/department";
      if (request.method === "PATCH" && pathname.startsWith(categoryDepartmentPrefix) && pathname.endsWith(categoryDepartmentSuffix)) {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        if (!syntheticCatalogCrudEnabled) {
          sendJson(response, 405, { message: "CRUD de catálogo deshabilitado en esta vista previa." });
          return;
        }
        try {
          const payload = await readJsonBody(request);
          if (!Object.prototype.hasOwnProperty.call(payload, "departmentId")
            || (payload.departmentId !== null && typeof payload.departmentId !== "string")) {
            throw new TypeError("El departamento debe ser un valor permitido o null.");
          }
          const departmentId = payload.departmentId === null ? null : payload.departmentId.trim().toLowerCase();
          if (departmentId && !["beauty", "fashion", "lifestyle"].includes(departmentId)) throw new TypeError("Departamento comercial inválido.");
          const categoryId = decodeURIComponent(pathname.slice(categoryDepartmentPrefix.length, -categoryDepartmentSuffix.length));
          const category = adminBootstrap.categories.find(item => item.id === categoryId);
          if (!category) {
            sendJson(response, 404, { message: "Categoría sintética no encontrada." });
            return;
          }
          category.departmentId = departmentId;
          sendJson(response, 200, { success: true, category });
        } catch (error) {
          sendJson(response, 400, { message: error instanceof Error ? error.message : "Departamento de categoría inválido." });
        }
        return;
      }

      if (request.method === "POST" && pathname === "/api/admin/contacts") {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        if (!syntheticCatalogCrudEnabled) {
          sendJson(response, 405, { message: "CRUD de contactos deshabilitado en esta vista previa." });
          return;
        }
        try {
          const payload = await readJsonBody(request);
          if (adminBootstrap.contacts.length >= 5) throw new TypeError("A maximum of 5 WhatsApp contacts is allowed");
          const label = String(payload.label ?? "").trim();
          const phone = String(payload.phone ?? "").replace(/\D/gu, "");
          if (!label || label.length > 60) throw new TypeError("Contact label must contain 1 to 60 characters");
          if (phone.length < 8 || phone.length > 15) throw new TypeError("WhatsApp phone must contain 8 to 15 digits including country code");
          if (payload.isPrimary !== undefined && typeof payload.isPrimary !== "boolean") throw new TypeError("isPrimary must be boolean");
          if (payload.showPublic !== undefined && typeof payload.showPublic !== "boolean") throw new TypeError("showPublic must be boolean");
          if (payload.isPrimary) adminBootstrap.contacts.forEach(item => { item.isPrimary = false; });
          const contact = { id: "qa-contact-" + (++syntheticContactSequence), label, phone, isPrimary: payload.isPrimary === true, showPublic: payload.showPublic !== false, sortOrder: adminBootstrap.contacts.length };
          adminBootstrap.contacts.push(contact);
          sendJson(response, 201, { success: true, contact });
        } catch (error) {
          sendJson(response, 400, { message: error instanceof Error ? error.message : "Contacto sintético inválido." });
        }
        return;
      }

      const syntheticContactPrefix = "/api/admin/contacts/";
      if (pathname.startsWith(syntheticContactPrefix) && (request.method === "PUT" || request.method === "DELETE")) {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        if (!syntheticCatalogCrudEnabled) {
          sendJson(response, 405, { message: "CRUD de contactos deshabilitado en esta vista previa." });
          return;
        }
        const contactId = decodeURIComponent(pathname.slice(syntheticContactPrefix.length));
        const index = adminBootstrap.contacts.findIndex(item => item.id === contactId);
        if (index < 0) {
          sendJson(response, 404, { message: "Contacto sintético no encontrado." });
          return;
        }
        if (request.method === "DELETE") {
          adminBootstrap.contacts.splice(index, 1);
          sendJson(response, 200, { success: true, deleted: true });
          return;
        }
        try {
          const payload = await readJsonBody(request);
          const label = String(payload.label ?? "").trim();
          const phone = String(payload.phone ?? "").replace(/\D/gu, "");
          if (!label || label.length > 60) throw new TypeError("Contact label must contain 1 to 60 characters");
          if (phone.length < 8 || phone.length > 15) throw new TypeError("WhatsApp phone must contain 8 to 15 digits including country code");
          if (payload.isPrimary !== undefined && typeof payload.isPrimary !== "boolean") throw new TypeError("isPrimary must be boolean");
          if (payload.showPublic !== undefined && typeof payload.showPublic !== "boolean") throw new TypeError("showPublic must be boolean");
          if (payload.isPrimary) adminBootstrap.contacts.forEach(item => { item.isPrimary = false; });
          const contact = { ...adminBootstrap.contacts[index], label, phone, isPrimary: payload.isPrimary === true, showPublic: payload.showPublic !== false };
          adminBootstrap.contacts[index] = contact;
          sendJson(response, 200, { success: true, contact });
        } catch (error) {
          sendJson(response, 400, { message: error instanceof Error ? error.message : "Contacto sintético inválido." });
        }
        return;
      }

      // Admin order state and reservation endpoints mirror the real contracts in this
      // local preview only. The fixture is in-memory and never calls Neon or R2.
      // Block 8 local preview: all delivery fixtures are process-local and synthetic.
      const syntheticDeliveryZoneMatch = pathname.match(/^\/api\/admin\/delivery-zones\/([^/]+)$/u);
      const syntheticDeliveryCarrierMatch = pathname.match(/^\/api\/admin\/delivery-carriers\/([^/]+)$/u);
      const syntheticOrderDeliveryQuoteMatch = pathname.match(/^\/api\/admin\/public-orders\/([^/]+)\/delivery$/u);
      const syntheticDeliveryStatusMatch = pathname.match(/^\/api\/admin\/deliveries\/([^/]+)\/status$/u);
      if (request.method === "POST" && pathname === "/api/admin/delivery-zones") {
        if (!isSyntheticAdminRequest(request)) { sendJson(response, 401, { message: "Sesión sintética requerida." }); return; }
        try {
          const payload = await readJsonBody(request);
          const name = String(payload.name || "").trim();
          const coverage = Array.isArray(payload.coverage) ? payload.coverage.map(value => String(value).trim()).filter(Boolean) : [];
          const rates = Array.isArray(payload.rates) ? payload.rates.map(rate => ({
            currencyCode: String(rate.currencyCode || "").toUpperCase(),
            amountMinor: Number(rate.amountMinor),
          })) : [];
          if (name.length < 2 || name.length > 80 || coverage.length < 1 || coverage.length > 40) throw new TypeError("Zona y cobertura son obligatorias.");
          if (rates.some(rate => !/^[A-Z]{3}$/u.test(rate.currencyCode) || !Number.isSafeInteger(rate.amountMinor) || rate.amountMinor < 0)) throw new TypeError("Tarifa de zona inválida.");
          if (new Set(rates.map(rate => rate.currencyCode)).size !== rates.length) throw new TypeError("No se permiten tarifas duplicadas por moneda.");
          const now = new Date().toISOString();
          const zone = {
            id: "qa-delivery-zone-" + (++syntheticDeliverySequence),
            name, coverage, rates, active: payload.active !== false,
            notes: String(payload.notes || "").slice(0, 500), createdAt: now, updatedAt: now,
          };
          syntheticDeliveryZones.push(zone);
          sendJson(response, 201, { success: true, zone: structuredClone(zone) });
        } catch (error) {
          sendJson(response, 400, { success: false, message: error instanceof Error ? error.message : "Zona sintética inválida." });
        }
        return;
      }
      if (request.method === "PATCH" && syntheticDeliveryZoneMatch) {
        if (!isSyntheticAdminRequest(request)) { sendJson(response, 401, { message: "Sesión sintética requerida." }); return; }
        try {
          const zone = syntheticDeliveryZones.find(item => item.id === decodeURIComponent(syntheticDeliveryZoneMatch[1]));
          if (!zone) { sendJson(response, 404, { message: "La zona sintética no existe." }); return; }
          const payload = await readJsonBody(request);
          Object.assign(zone, {
            name: String(payload.name || zone.name).trim(),
            coverage: Array.isArray(payload.coverage) ? payload.coverage.map(value => String(value).trim()).filter(Boolean) : zone.coverage,
            rates: Array.isArray(payload.rates) ? payload.rates.map(rate => ({ currencyCode: String(rate.currencyCode || "").toUpperCase(), amountMinor: Number(rate.amountMinor) })) : zone.rates,
            active: payload.active === undefined ? zone.active : payload.active === true,
            notes: String(payload.notes ?? zone.notes).slice(0, 500),
            updatedAt: new Date().toISOString(),
          });
          if (zone.name.length < 2 || !zone.coverage.length || zone.rates.some(rate => !/^[A-Z]{3}$/u.test(rate.currencyCode) || !Number.isSafeInteger(rate.amountMinor) || rate.amountMinor < 0)) throw new TypeError("Zona sintética inválida.");
          sendJson(response, 200, { success: true, zone: structuredClone(zone) });
        } catch (error) {
          sendJson(response, 400, { success: false, message: error instanceof Error ? error.message : "Zona sintética inválida." });
        }
        return;
      }
      if (request.method === "POST" && pathname === "/api/admin/delivery-carriers") {
        if (!isSyntheticAdminRequest(request)) { sendJson(response, 401, { message: "Sesión sintética requerida." }); return; }
        try {
          const payload = await readJsonBody(request);
          const name = String(payload.name || "").trim();
          const estimatedMinDays = payload.estimatedMinDays == null ? null : Number(payload.estimatedMinDays);
          const estimatedMaxDays = payload.estimatedMaxDays == null ? null : Number(payload.estimatedMaxDays);
          if (name.length < 2 || name.length > 100) throw new TypeError("Nombre de operador inválido.");
          if ((estimatedMinDays === null) !== (estimatedMaxDays === null) ||
              (estimatedMinDays !== null && (!Number.isSafeInteger(estimatedMinDays) || !Number.isSafeInteger(estimatedMaxDays) || estimatedMinDays < 0 || estimatedMaxDays < estimatedMinDays || estimatedMaxDays > 90))) {
            throw new TypeError("Rango de días del operador inválido.");
          }
          const now = new Date().toISOString();
          const carrier = {
            id: "qa-delivery-carrier-" + (++syntheticDeliverySequence),
            name, active: payload.active !== false, estimatedMinDays, estimatedMaxDays,
            notes: String(payload.notes || "").slice(0, 500), createdAt: now, updatedAt: now,
          };
          syntheticDeliveryCarriers.push(carrier);
          sendJson(response, 201, { success: true, carrier: structuredClone(carrier) });
        } catch (error) {
          sendJson(response, 400, { success: false, message: error instanceof Error ? error.message : "Operador sintético inválido." });
        }
        return;
      }
      if (request.method === "PATCH" && syntheticDeliveryCarrierMatch) {
        if (!isSyntheticAdminRequest(request)) { sendJson(response, 401, { message: "Sesión sintética requerida." }); return; }
        try {
          const carrier = syntheticDeliveryCarriers.find(item => item.id === decodeURIComponent(syntheticDeliveryCarrierMatch[1]));
          if (!carrier) { sendJson(response, 404, { message: "El operador sintético no existe." }); return; }
          const payload = await readJsonBody(request);
          const min = payload.estimatedMinDays === undefined ? carrier.estimatedMinDays : payload.estimatedMinDays == null ? null : Number(payload.estimatedMinDays);
          const max = payload.estimatedMaxDays === undefined ? carrier.estimatedMaxDays : payload.estimatedMaxDays == null ? null : Number(payload.estimatedMaxDays);
          if ((min === null) !== (max === null) || (min !== null && (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 0 || max < min || max > 90))) throw new TypeError("Rango de días del operador inválido.");
          Object.assign(carrier, {
            name: String(payload.name || carrier.name).trim(),
            active: payload.active === undefined ? carrier.active : payload.active === true,
            estimatedMinDays: min, estimatedMaxDays: max,
            notes: String(payload.notes ?? carrier.notes).slice(0, 500), updatedAt: new Date().toISOString(),
          });
          sendJson(response, 200, { success: true, carrier: structuredClone(carrier) });
        } catch (error) {
          sendJson(response, 400, { success: false, message: error instanceof Error ? error.message : "Operador sintético inválido." });
        }
        return;
      }
      if (request.method === "POST" && syntheticOrderDeliveryQuoteMatch) {
        if (!isSyntheticAdminRequest(request)) { sendJson(response, 401, { message: "Sesión sintética requerida." }); return; }
        try {
          const order = syntheticPublicOrders.find(item => item.id === decodeURIComponent(syntheticOrderDeliveryQuoteMatch[1]));
          if (!order) { sendJson(response, 404, { message: "El pedido sintético no existe." }); return; }
          if (!["received", "reviewing"].includes(order.status)) throw new TypeError("La cotización debe realizarse antes de solicitar confirmación.");
          const payload = await readJsonBody(request);
          const deliveryMethod = payload.deliveryMethod === "pickup" ? "pickup" : "delivery";
          const destinationArea = deliveryMethod === "pickup" ? "Recogida en punto acordado" : String(payload.destinationArea || "").trim();
          if (deliveryMethod === "delivery" && (destinationArea.length < 2 || destinationArea.length > 100)) throw new TypeError("Municipio o localidad inválidos.");
          const zone = payload.zoneId ? syntheticDeliveryZones.find(item => item.id === String(payload.zoneId)) : null;
          const carrier = payload.carrierId ? syntheticDeliveryCarriers.find(item => item.id === String(payload.carrierId)) : null;
          if (payload.zoneId && !zone) throw new TypeError("La zona seleccionada no existe.");
          if (payload.carrierId && !carrier) throw new TypeError("El operador seleccionado no existe.");
          if (carrier && !carrier.active) throw new TypeError("El operador está desactivado.");
          let quotedFeeMinor = 0, zoneId = null;
          let zoneNameSnapshot = deliveryMethod === "pickup" ? "Recogida" : "Cotización manual";
          const manualQuote = payload.manualQuote === true;
          let reason = "";
          if (deliveryMethod === "delivery" && !manualQuote) {
            if (!zone || !zone.active || !zone.coverage.some(value => value.toLocaleLowerCase("es-NI") === destinationArea.toLocaleLowerCase("es-NI"))) {
              throw new TypeError("Seleccioná una zona activa que cubra el destino.");
            }
            const rate = zone.rates.find(item => item.currencyCode === order.currencyCode);
            if (!rate) throw new TypeError("No existe tarifa configurada para la moneda del pedido.");
            quotedFeeMinor = rate.amountMinor;
            zoneId = zone.id;
            zoneNameSnapshot = zone.name;
          } else if (deliveryMethod === "delivery" && manualQuote) {
            quotedFeeMinor = Number(payload.quotedFeeMinor);
            reason = String(payload.manualQuoteReason || "").trim();
            if (!Number.isSafeInteger(quotedFeeMinor) || quotedFeeMinor < 0 || reason.length < 3 || reason.length > 500) throw new TypeError("Cotización manual inválida.");
          }
          const now = new Date().toISOString();
          const delivery = {
            id: order.delivery?.id || "qa-delivery-" + (++syntheticDeliverySequence),
            orderId: order.id,
            trackingReference: order.delivery?.trackingReference || (String(++syntheticDeliveryEventSequence).padStart(2, "0") + "A".repeat(30)).slice(-32),
            deliveryMethod, destinationArea, zoneId, zoneNameSnapshot,
            carrierId: carrier?.id || null, carrierNameSnapshot: carrier?.name || null,
            currencyCode: order.currencyCode, quotedFeeMinor,
            estimatedMinDays: carrier?.estimatedMinDays ?? null, estimatedMaxDays: carrier?.estimatedMaxDays ?? null,
            manualQuote, manualQuoteReason: reason,
            status: carrier ? "assigned" : "quoted",
            createdAt: order.delivery?.createdAt || now, updatedAt: now,
            events: [...(order.delivery?.events || []), {
              id: "qa-delivery-event-" + (++syntheticDeliveryEventSequence),
              sequence: (order.delivery?.events || []).length + 1,
              fromStatus: order.delivery?.status || null,
              toStatus: carrier ? "assigned" : "quoted",
              actor: { type: "admin", id: "qa-owner" },
              reason: reason || "Tarifa sintética configurada",
              publicMessage: "La cotización de entrega está lista.",
              isPublic: true, metadata: { synthetic: true }, createdAt: now,
            }],
          };
          order.delivery = delivery;
          order.updatedAt = now;
          sendJson(response, 201, { success: true, delivery: structuredClone(delivery) });
        } catch (error) {
          sendJson(response, 409, { success: false, message: error instanceof Error ? error.message : "Cotización sintética inválida." });
        }
        return;
      }
      if (request.method === "PATCH" && syntheticDeliveryStatusMatch) {
        if (!isSyntheticAdminRequest(request)) { sendJson(response, 401, { message: "Sesión sintética requerida." }); return; }
        try {
          const delivery = syntheticPublicOrders.map(order => order.delivery).find(item => item?.id === decodeURIComponent(syntheticDeliveryStatusMatch[1]));
          if (!delivery) { sendJson(response, 404, { message: "La entrega sintética no existe." }); return; }
          const order = syntheticPublicOrders.find(item => item.id === delivery.orderId);
          const payload = await readJsonBody(request);
          const toStatus = String(payload.toStatus || "");
          const transitions = {
            quoted: ["assigned", "preparing", "cancelled"],
            assigned: ["preparing", "cancelled"],
            preparing: delivery.deliveryMethod === "pickup" ? ["dispatched", "delivered", "cancelled"] : ["dispatched", "cancelled"],
            dispatched: ["attempt_failed", "delivered"],
            attempt_failed: ["return_pending"],
            return_pending: ["returned"],
            delivered: [], returned: [], cancelled: [],
          };
          if (!(transitions[delivery.status] || []).includes(toStatus)) throw new TypeError("Transición logística inválida.");
          const reservation = order.reservation;
          if (toStatus === "delivered" && reservation?.status !== "committed") throw new TypeError("Comprometé el inventario antes de confirmar entrega.");
          if (toStatus === "return_pending" && reservation?.status !== "return_pending") throw new TypeError("Registrá la devolución pendiente en inventario.");
          if (toStatus === "returned" && reservation?.status !== "restocked") throw new TypeError("La reposición verificada es obligatoria.");
          const now = new Date().toISOString();
          const previous = delivery.status;
          delivery.status = toStatus;
          delivery.updatedAt = now;
          delivery.events.push({
            id: "qa-delivery-event-" + (++syntheticDeliveryEventSequence),
            sequence: delivery.events.length + 1,
            fromStatus: previous, toStatus,
            actor: { type: "admin", id: "qa-owner" },
            reason: String(payload.reason || ""), publicMessage: String(payload.publicMessage || ""),
            isPublic: payload.isPublic === true, metadata: { synthetic: true }, createdAt: now,
          });
          sendJson(response, 200, { success: true, delivery: structuredClone(delivery) });
        } catch (error) {
          sendJson(response, 409, { success: false, message: error instanceof Error ? error.message : "Transición logística sintética inválida." });
        }
        return;
      }

      const syntheticPublicOrderStatusMatch = pathname.match(/^\/api\/admin\/public-orders\/([^/]+)\/status$/u);
      if (request.method === "PATCH" && syntheticPublicOrderStatusMatch) {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        try {
          const orderId = decodeURIComponent(syntheticPublicOrderStatusMatch[1]);
          const order = syntheticPublicOrders.find(item => item.id === orderId);
          if (!order) { sendJson(response, 404, { message: "La solicitud sintética no existe." }); return; }
          const payload = await readJsonBody(request);
          const toStatus = String(payload.toStatus || "");
          const reason = String(payload.reason || "").trim();
          const transitions = {
            received: ["reviewing", "cancelled", "rejected"],
            reviewing: ["awaiting_customer_acceptance", "cancelled", "rejected"],
            awaiting_customer_acceptance: ["accepted", "cancelled", "rejected"],
            accepted: ["preparing", "cancelled"],
            preparing: ["in_transit", "delivered", "cancelled"],
            in_transit: ["delivered", "cancelled"],
            delivered: ["completed"],
            completed: [],
            cancelled: [],
            rejected: []
          };
          if (reason.length < 3 || reason.length > 500) throw new TypeError("El motivo debe contener entre 3 y 500 caracteres.");
          if (!(transitions[order.status] || []).includes(toStatus)) {
            sendJson(response, 409, { message: "La transición solicitada no está permitida." });
            return;
          }
          if (["awaiting_customer_acceptance", "accepted"].includes(toStatus) && !order.delivery) {
            sendJson(response, 409, { message: "Primero guardá la cotización logística." });
            return;
          }
          if (toStatus === "in_transit" && order.delivery?.status !== "dispatched") {
            sendJson(response, 409, { message: "La entrega debe estar despachada." });
            return;
          }
          if (toStatus === "delivered" && order.delivery?.status !== "delivered") {
            sendJson(response, 409, { message: "La entrega logística debe completarse primero." });
            return;
          }
          if (toStatus === "cancelled" && order.reservation?.status === "active") {
            sendJson(response, 409, { message: "Liberá la reserva antes de cancelar el pedido." });
            return;
          }
          if (toStatus === "cancelled" && ["committed", "return_pending"].includes(order.reservation?.status)) {
            sendJson(response, 409, { message: "Registrá y verificá la devolución antes de cancelar el pedido." });
            return;
          }
          let reservation = order.reservation || null;
          if (toStatus === "accepted") {
            if (reservation) { sendJson(response, 409, { message: "La solicitud ya tiene una reserva." }); return; }
            const reservable = order.items.map(item => {
              const product = syntheticProducts.find(record => record.id === item.productId);
              if (!product || Number(product.stockQuantity || 0) < item.quantity) throw new TypeError("Existencias insuficientes para aceptar la solicitud.");
              return { productId: product.id, productName: product.name, quantity: item.quantity };
            });
            const createdAt = new Date().toISOString();
            reservation = {
              id: "qa-reservation-" + (++syntheticReservationSequence),
              orderId: order.id,
              status: "active",
              createdAt,
              updatedAt: createdAt,
              expiresAt: null,
              items: reservable
            };
            order.reservation = reservation;
          }
          const previousStatus = order.status;
          order.status = toStatus;
          order.updatedAt = new Date().toISOString();
          order.events.push({
            sequence: order.events.length + 1,
            fromStatus: previousStatus,
            toStatus,
            actor: { type: "admin", id: "qa-owner" },
            reason,
            metadata: { synthetic: true },
            createdAt: order.updatedAt
          });
          sendJson(response, 200, { success: true, order: structuredClone(order), reservation: structuredClone(order.reservation || null) });
        } catch (error) {
          sendJson(response, 400, { success: false, message: error instanceof Error ? error.message : "Transición sintética inválida." });
        }
        return;
      }

      const syntheticReservationActionMatch = pathname.match(/^\/api\/admin\/inventory-reservations\/([^/]+)\/(commit|release|return-pending|restock)$/u);
      if (request.method === "POST" && syntheticReservationActionMatch) {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        try {
          const reservationId = decodeURIComponent(syntheticReservationActionMatch[1]);
          const action = syntheticReservationActionMatch[2];
          const payload = await readJsonBody(request);
          const order = syntheticPublicOrders.find(item => item.reservation?.id === reservationId);
          if (!order?.reservation) { sendJson(response, 404, { message: "La reserva sintética no existe." }); return; }
          const reservation = order.reservation;
          const reason = String(payload.reason || (action === "restock" ? "Devolución física verificada y repuesta" : "")).trim();
          if (reason.length < 3 || reason.length > 500) throw new TypeError("El motivo debe contener entre 3 y 500 caracteres.");
          if (action === "commit") {
            if (reservation.status !== "active") { sendJson(response, 409, { message: "Solo se puede comprometer una reserva activa." }); return; }
            const products = reservation.items.map(item => {
              const product = syntheticProducts.find(record => record.id === item.productId);
              if (!product || Number(product.stockQuantity || 0) < item.quantity) throw new TypeError("Las existencias cambiaron; la reserva no puede comprometerse.");
              return { product, item };
            });
            for (const { product, item } of products) {
              const before = Number(product.stockQuantity || 0);
              product.stockQuantity = before - item.quantity;
              recordSyntheticStockMovement({
                productId: product.id, productName: product.name, type: "reservation_commit",
                quantityChange: -item.quantity, quantityBefore: before, quantityAfter: product.stockQuantity,
                reason, referenceId: order.id
              });
            }
            reservation.status = "committed";
          } else if (action === "release") {
            if (reservation.status !== "active") { sendJson(response, 409, { message: "Solo se puede liberar una reserva activa." }); return; }
            reservation.status = "released";
          } else if (action === "return-pending") {
            if (reservation.status !== "committed") { sendJson(response, 409, { message: "La reserva debe estar comprometida antes de registrar una devolución." }); return; }
            reservation.status = "return_pending";
          } else if (action === "restock") {
            if (reservation.status !== "return_pending") { sendJson(response, 409, { message: "La devolución debe estar pendiente de verificación." }); return; }
            const verificationReference = String(payload.verificationReference || "").trim();
            if (verificationReference.length < 4 || verificationReference.length > 120) throw new TypeError("La referencia de verificación física es obligatoria.");
            for (const item of reservation.items) {
              const product = syntheticProducts.find(record => record.id === item.productId);
              if (!product) throw new TypeError("No se encontró el producto para reponer.");
              const before = Number(product.stockQuantity || 0);
              product.stockQuantity = before + item.quantity;
              recordSyntheticStockMovement({
                productId: product.id, productName: product.name, type: "order_return",
                quantityChange: item.quantity, quantityBefore: before, quantityAfter: product.stockQuantity,
                reason: "Devolución física verificada · " + verificationReference, referenceId: order.id
              });
            }
            reservation.verificationReference = verificationReference;
            reservation.verifiedAt = new Date().toISOString();
            reservation.status = "restocked";
          }
          reservation.updatedAt = new Date().toISOString();
          sendJson(response, 200, { success: true, reservation: structuredClone(reservation), order: structuredClone(order) });
        } catch (error) {
          sendJson(response, 400, { success: false, message: error instanceof Error ? error.message : "Acción de reserva sintética inválida." });
        }
        return;
      }

      // Synthetic product-create is permitted only for authenticated QA sessions.
      // It is held in process memory, never reaches Neon/R2, and is used to exercise
      // the real browser form payload/refresh path without production data.
      if (request.method === "GET" && pathname === "/api/admin/bootstrap-data" && syntheticBootstrapFailures > 0) {
        syntheticBootstrapFailures--;
        sendJson(response, 503, { message: "Fallo de bootstrap simulado para probar recuperación tras guardar." });
        return;
      }

      // Creative Studio reads the same isolated synthetic product catalogue as Admin.
      // Keep this GET fixture authenticated and in-memory; never access production data.
      if (request.method === "GET" && pathname === "/api/admin/products") {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { success: false, message: "Sesión sintética requerida." });
          return;
        }
        sendJson(response, 200, {
          success: true,
          products: structuredClone(syntheticProducts),
        });
        return;
      }

      if (request.method === "POST" && pathname === "/api/admin/products") {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        try {
          const payload = await readJsonBody(request);
          if (payload.name === "QA Simulated API Failure") {
            sendJson(response, 422, { message: "Fallo de API simulado para comprobar recuperación del formulario." });
            return;
          }
          const activeCategory = adminBootstrap.categories.find(category =>
            category.id === payload.catalogCategoryId && category.isActive === true);
          if (!activeCategory) {
            sendJson(response, 400, { message: "La categoría seleccionada no está activa en el laboratorio." });
            return;
          }
          const categoryTemplate = activeCategory.slug === "body-mist" ? "body-mist"
            : activeCategory.slug === "sets" ? "sets"
            : activeCategory.slug === "decants" ? "decants" : "perfumes";
          if (payload.categoryId !== categoryTemplate) {
            sendJson(response, 400, { message: "La plantilla del producto no coincide con su categoría." });
            return;
          }
          if (!payload.name || !payload.productType || !payload.prices || !Object.keys(payload.prices).length ||
              !Number.isFinite(Number(payload.purchaseCost)) || !Number.isFinite(Number(payload.stockQuantity))) {
            sendJson(response, 400, { message: "El laboratorio rechazó un producto incompleto." });
            return;
          }
          if (categoryTemplate === "decants") {
            const source = syntheticProducts.find(product => product.id === payload.attributes?.parentFragranceId && product.categoryId === "perfumes");
            if (!source || Number(payload.attributes?.volumeMl) <= 0) {
              sendJson(response, 400, { message: "El decant requiere un perfume de origen simulado válido y volumen positivo." });
              return;
            }
          }
          const id = "qa-product-" + (++syntheticProductSequence);
          const currency = Object.keys(payload.prices)[0];
          const product = {
            ...payload,
            id,
            slug: String(payload.name).toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-|-$/gu, ""),
            price: { amount: Number(payload.prices[currency]), currency },
            prices: Object.fromEntries(Object.entries(payload.prices).map(([code, amount]) => [code, Number(amount)])),
            stockQuantity: Number(payload.stockQuantity ?? 0),
            images: [],
            tags: Array.isArray(payload.tags) ? payload.tags : []
          };
          syntheticProducts.push(product);
          if (product.stockQuantity > 0) recordSyntheticStockMovement({
            productId: id, productName: product.name, type: "initial",
            quantityChange: product.stockQuantity, quantityBefore: 0, quantityAfter: product.stockQuantity,
            reason: payload.stockMovementReason || "Stock inicial registrado", referenceId: id
          });
          sendJson(response, 201, { success: true, product });
        } catch (error) {
          sendJson(response, 400, { message: error instanceof Error ? error.message : "Producto sintético inválido." });
        }
        return;
      }

      // Synthetic product PUT/DELETE supports CRUD browser QA in process memory only.
      // It never connects to Neon or R2 and always requires the isolated QA session.
      const syntheticProductMatch = pathname.match(/^\/api\/admin\/products\/([^/]+)$/u);
      if (syntheticProductMatch && (request.method === "PUT" || request.method === "DELETE")) {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        const productId = syntheticProductMatch[1];
        const productIndex = syntheticProducts.findIndex(product => String(product.id) === productId);
        if (productIndex < 0) {
          sendJson(response, 404, { message: "Producto sintético no encontrado." });
          return;
        }
        if (request.method === "PUT") {
          try {
            const payload = await readJsonBody(request);
            if (payload.name === "QA Simulated Update Failure") {
              sendJson(response, 422, { message: "Fallo de actualización simulado para comprobar recuperación del formulario." });
              return;
            }
            const activeCategory = adminBootstrap.categories.find(category =>
              category.id === (payload.catalogCategoryId ?? syntheticProducts[productIndex].catalogCategoryId) && category.isActive === true);
            if (!activeCategory) {
              sendJson(response, 400, { message: "La categoría seleccionada no está activa en el laboratorio." });
              return;
            }
            const categoryTemplate = activeCategory.slug === "body-mist" ? "body-mist"
              : activeCategory.slug === "sets" ? "sets"
              : activeCategory.slug === "decants" ? "decants" : "perfumes";
            if ((payload.categoryId ?? syntheticProducts[productIndex].categoryId) !== categoryTemplate) {
              sendJson(response, 400, { message: "La plantilla del producto no coincide con su categoría." });
              return;
            }
            if (!String(payload.name ?? "").trim() || !payload.productType || !payload.prices ||
                !Object.keys(payload.prices).length || !Number.isFinite(Number(payload.purchaseCost)) ||
                !Number.isSafeInteger(Number(payload.stockQuantity)) || Number(payload.stockQuantity) < 0) {
              sendJson(response, 400, { message: "El laboratorio rechazó una actualización incompleta." });
              return;
            }
            const current = syntheticProducts[productIndex];
            const previousStock = Number(current.stockQuantity ?? 0);
            const nextStock = Number(payload.stockQuantity ?? previousStock);
            const prices = Object.fromEntries(Object.entries(payload.prices).map(([code, amount]) => [code, Number(amount)]));
            const currency = Object.keys(prices)[0];
            const updated = {
              ...current,
              ...payload,
              id: current.id,
              slug: String(payload.name).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/gu, "").replace(/[^a-z0-9]+/gu, "-").replace(/^-|-$/gu, ""),
              prices,
              price: { amount: prices[currency], currency },
              stockQuantity: nextStock,
              images: Array.isArray(payload.images) ? payload.images : current.images,
              tags: Array.isArray(payload.tags) ? payload.tags : current.tags
            };
            syntheticProducts[productIndex] = updated;
            if (nextStock !== previousStock) recordSyntheticStockMovement({
              productId: current.id, productName: updated.name, type: "adjustment",
              quantityChange: nextStock - previousStock, quantityBefore: previousStock, quantityAfter: nextStock,
              reason: payload.stockMovementReason || "Ajuste manual desde la ficha del producto", referenceId: current.id
            });
            sendJson(response, 200, { success: true, product: updated });
          } catch (error) {
            sendJson(response, 400, { message: error instanceof Error ? error.message : "Actualización sintética inválida." });
          }
          return;
        }

        const current = syntheticProducts[productIndex];
        if (current.name === "QA Simulated Delete Failure") {
          sendJson(response, 503, { message: "Fallo de eliminación simulado para comprobar recuperación del inventario." });
          return;
        }
        const currentStock = Number(current.stockQuantity ?? 0);
        if (currentStock > 0) recordSyntheticStockMovement({
          productId: null, productName: current.name, type: "product_removed",
          quantityChange: -currentStock, quantityBefore: currentStock, quantityAfter: 0,
          reason: "Existencias retiradas al eliminar el producto", referenceId: current.id
        });
        syntheticProducts.splice(productIndex, 1);
        if (current.name === "QA Simulated Delete Refresh Failure") syntheticBootstrapFailures = 1;
        sendJson(response, 200, { success: true, deleted: true });
        return;
      }

      // Customer records are synthetic, process-local fixtures for the Admin browser audit.
      // This route never touches Neon or production data.
      if (request.method === "POST" && pathname === "/api/admin/customers") {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        try {
          const payload = await readJsonBody(request);
          const fullName = String(payload.fullName ?? "").trim().replace(/\s+/gu, " ");
          if (fullName.length < 2 || fullName.length > 120) throw new TypeError("El nombre debe contener entre 2 y 120 caracteres.");
          const customer = {
            id: "qa-customer-" + (++syntheticCustomerSequence),
            fullName,
            phone: String(payload.phone ?? "").trim(),
            email: String(payload.email ?? "").trim().toLowerCase(),
            notes: String(payload.notes ?? "").trim(),
            isActive: payload.isActive !== false
          };
          syntheticCustomers.push(customer);
          sendJson(response, 201, { success: true, customer });
        } catch (error) {
          sendJson(response, 400, { message: error instanceof Error ? error.message : "Cliente sintético inválido." });
        }
        return;
      }

      const syntheticCustomerMatch = pathname.match(/^\/api\/admin\/customers\/([^/]+)$/u);
      const syntheticCustomerStatusMatch = pathname.match(/^\/api\/admin\/customers\/([^/]+)\/status$/u);
      if (syntheticCustomerMatch && request.method === "PUT") {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        try {
          const payload = await readJsonBody(request);
          const customer = syntheticCustomers.find(item => item.id === decodeURIComponent(syntheticCustomerMatch[1]));
          if (!customer) {
            sendJson(response, 404, { message: "Cliente sintético no encontrado." });
            return;
          }
          const fullName = String(payload.fullName ?? "").trim().replace(/\s+/gu, " ");
          if (fullName.length < 2 || fullName.length > 120) throw new TypeError("El nombre debe contener entre 2 y 120 caracteres.");
          Object.assign(customer, {
            fullName,
            phone: String(payload.phone ?? "").trim(),
            email: String(payload.email ?? "").trim().toLowerCase(),
            notes: String(payload.notes ?? "").trim(),
            isActive: payload.isActive !== false
          });
          sendJson(response, 200, { success: true, customer });
        } catch (error) {
          sendJson(response, 400, { message: error instanceof Error ? error.message : "Actualización sintética inválida." });
        }
        return;
      }
      if (syntheticCustomerStatusMatch && request.method === "PATCH") {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        try {
          const payload = await readJsonBody(request);
          if (typeof payload.isActive !== "boolean") throw new TypeError("El estado debe ser verdadero o falso.");
          const customer = syntheticCustomers.find(item => item.id === decodeURIComponent(syntheticCustomerStatusMatch[1]));
          if (!customer) {
            sendJson(response, 404, { message: "Cliente sintético no encontrado." });
            return;
          }
          customer.isActive = payload.isActive;
          sendJson(response, 200, { success: true, customer });
        } catch (error) {
          sendJson(response, 400, { message: error instanceof Error ? error.message : "Estado sintético inválido." });
        }
        return;
      }

      // Operating expenses are synthetic and remain isolated to this local preview process.
      // Browser QA never persists these records to Neon or production.
      const syntheticExpensePaymentMatch = pathname.match(/^\/api\/admin\/operating-expenses\/([^/]+)\/payments$/u);
      const syntheticExpenseMatch = pathname.match(/^\/api\/admin\/operating-expenses\/([^/]+)$/u);
      if (request.method === "POST" && pathname === "/api/admin/operating-expenses") {
        if (!isSyntheticAdminRequest(request)) { sendJson(response, 401, { message: "Sesión sintética requerida." }); return; }
        try {
          const payload = await readJsonBody(request);
          const description = String(payload.description ?? "").trim();
          const category = String(payload.category ?? "");
          const currency = String(payload.currency ?? "").toUpperCase();
          const amount = Number(payload.amount);
          const expenseDate = String(payload.expenseDate ?? "");
          const notes = String(payload.notes ?? "").trim();
          const installmentCount = Number(payload.installmentCount ?? 1);
          const initial = payload.initialPayment && typeof payload.initialPayment === "object" ? payload.initialPayment : { amount, paymentMethod: payload.paymentMethod || "other", bankAccountId: payload.bankAccountId ?? null, paidAt: expenseDate };
          const initialAmount = Number(initial.amount ?? 0);
          const paymentMethod = String(initial.paymentMethod || "other");
          const bankAccountId = paymentMethod === "transfer" ? String(initial.bankAccountId || "") : null;
          if (!["cash","transfer","card","other"].includes(paymentMethod)) throw new TypeError("Método de pago inválido.");
          if (!Number.isSafeInteger(installmentCount) || installmentCount < 1 || installmentCount > 50) throw new TypeError("La cantidad de pagos debe estar entre 1 y 50.");
          if (!Number.isFinite(initialAmount) || initialAmount < 0 || initialAmount > amount || Math.round(initialAmount*100)!==initialAmount*100) throw new TypeError("El primer abono no es válido.");
          if (initialAmount > 0 && paymentMethod === "transfer" && !bankAccountId) throw new TypeError("Seleccioná la cuenta bancaria del primer abono.");
          if (initialAmount > 0 && installmentCount === 1 && initialAmount !== amount) throw new TypeError("Un solo pago debe liquidar el gasto.");
          if (description.length < 2 || description.length > 160) throw new TypeError("La descripción debe contener entre 2 y 160 caracteres.");
          if (!["delivery","marketing","rent","utilities","supplies","packaging","fees","transport","taxes","other"].includes(category)) throw new TypeError("Categoría de gasto inválida.");
          if (!adminBootstrap.currencies.some(item=>item.code===currency&&item.enabled!==false)) throw new TypeError("Moneda de gasto inválida.");
          if (!Number.isFinite(amount) || amount <= 0 || Math.round(amount*100)!==amount*100) throw new TypeError("El monto del gasto no es válido.");
          const parsedDate = new Date(expenseDate+"T12:00:00Z");
          if (!/^\d{4}-\d{2}-\d{2}$/u.test(expenseDate) || !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0,10)!==expenseDate) throw new TypeError("La fecha del gasto no es válida.");
          if (notes.length > 500) throw new TypeError("La nota admite hasta 500 caracteres.");
          const paidAt = String(initial.paidAt || expenseDate);
          const parsedPaidAt = new Date(paidAt+"T12:00:00Z");
          if (initialAmount > 0 && (!/^\d{4}-\d{2}-\d{2}$/u.test(paidAt) || !Number.isFinite(parsedPaidAt.getTime()) || parsedPaidAt.toISOString().slice(0,10)!==paidAt)) throw new TypeError("La fecha del primer abono no es válida.");
          const baseCurrency = adminBootstrap.currencySettings?.baseCurrency || "NIO";
          const usdToNioRate = Number(adminBootstrap.currencySettings?.usdToNioRate);
          const rate = currency===baseCurrency?1:currency==="USD"&&baseCurrency==="NIO"?usdToNioRate:currency==="NIO"&&baseCurrency==="USD"?1/usdToNioRate:null;
          if(!Number.isFinite(rate)||rate<=0)throw new TypeError("La tasa contable no está disponible.");
          const baseAmount = Math.round(amount*rate*100)/100;
          const initialPayment = initialAmount > 0 ? {
            id:"qa-operating-expense-payment-"+(++syntheticPaymentSequence),
            amount:initialAmount,currency,paymentMethod,bankAccountId,paidAt,
            baseCurrency,baseAmount:Math.round(initialAmount*rate*100)/100,exchangeRateToBase:rate
          } : null;
          if (initialPayment?.paymentMethod === "transfer") {
            const account=syntheticBankAccounts.find(item=>item.id===bankAccountId&&item.isActive&&item.currency===currency);
            if(!account)throw new TypeError("La cuenta bancaria no existe, está inactiva o usa otra moneda.");
            if(Number(account.balance)<initialAmount)throw new TypeError("Fondos insuficientes en la cuenta bancaria sintética.");
            account.balance=Math.round((Number(account.balance)-initialAmount)*100)/100;
            account.balanceMinor=Math.round(account.balance*100);
            syntheticBankTransactions.unshift({id:"qa-bank-expense-"+initialPayment.id,bankAccountId,currency,direction:"outflow",amount:initialAmount,source:"operating_expense",sourceId:initialPayment.id,createdAt:new Date().toISOString()});
          }
          const expense = {
            id:"qa-operating-expense-"+(++syntheticOperatingExpenseSequence),
            description,category,currency,amount,paymentMethod:initialPayment?.paymentMethod||"other",expenseDate,notes,
            baseCurrency,baseAmount,exchangeRateToBase:rate,createdAt:new Date().toISOString(),
            paymentScheduleEnabled:true,installmentCount,paidAmount:initialAmount,
            outstanding:Math.max(0,Math.round((amount-initialAmount)*100)/100),
            paidInstallmentCount:initialPayment?1:0,payments:initialPayment?[initialPayment]:[]
          };
          syntheticOperatingExpenses.unshift(expense);
          sendJson(response,201,{success:true,expense:structuredClone(expense)});
        } catch(error) {
          sendJson(response,400,{message:error instanceof Error?error.message:"Gasto sintético inválido."});
        }
        return;
      }
      if (request.method === "POST" && syntheticExpensePaymentMatch) {
        if (!isSyntheticAdminRequest(request)) { sendJson(response, 401, { message: "Sesión sintética requerida." }); return; }
        try {
          const expense=syntheticOperatingExpenses.find(item=>item.id===decodeURIComponent(syntheticExpensePaymentMatch[1]));
          if(!expense||expense.paymentScheduleEnabled!==true)throw new TypeError("El gasto no admite abonos.");
          const payload=await readJsonBody(request);
          const amount=Number(payload.amount), remaining=Number(expense.outstanding||0);
          const paymentMethod=String(payload.paymentMethod||"cash");
          if(!Number.isFinite(amount)||amount<=0||Math.round(amount*100)!==amount*100||amount>remaining)throw new TypeError("El abono supera el saldo pendiente.");
          if(expense.paidInstallmentCount>=expense.installmentCount)throw new TypeError("Ya se registraron todos los pagos acordados.");
          if(expense.paidInstallmentCount+1===expense.installmentCount&&amount!==remaining)throw new TypeError("El último pago debe liquidar el saldo pendiente completo.");
          if(!["cash","transfer","card","other"].includes(paymentMethod))throw new TypeError("Método de pago inválido.");
          const currency=expense.currency, bankAccountId=paymentMethod==="transfer"?String(payload.bankAccountId||""):null;
          if(paymentMethod==="transfer"&&!bankAccountId)throw new TypeError("Seleccioná la cuenta bancaria del abono.");
          if(paymentMethod==="transfer"){
            const account=syntheticBankAccounts.find(item=>item.id===bankAccountId&&item.isActive&&item.currency===currency);
            if(!account)throw new TypeError("La cuenta bancaria no existe, está inactiva o usa otra moneda.");
            if(Number(account.balance)<amount)throw new TypeError("Fondos insuficientes en la cuenta bancaria sintética.");
            account.balance=Math.round((Number(account.balance)-amount)*100)/100;
            account.balanceMinor=Math.round(account.balance*100);
          }
          const paidAt=String(payload.paidAt||"");
          const parsedPaidAt=new Date(paidAt+"T12:00:00Z");
          if(!/^\d{4}-\d{2}-\d{2}$/u.test(paidAt)||!Number.isFinite(parsedPaidAt.getTime())||parsedPaidAt.toISOString().slice(0,10)!==paidAt)throw new TypeError("La fecha del abono no es válida.");
          const rate=Number(expense.exchangeRateToBase||1);
          const payment={
            id:"qa-operating-expense-payment-"+(++syntheticPaymentSequence),
            amount,currency,paymentMethod,bankAccountId,paidAt,baseCurrency:expense.baseCurrency,
            baseAmount:Math.round(amount*rate*100)/100,exchangeRateToBase:rate
          };
          expense.payments.push(payment);
          expense.paidAmount=Math.round((Number(expense.paidAmount||0)+amount)*100)/100;
          expense.outstanding=Math.max(0,Math.round((expense.amount-expense.paidAmount)*100)/100);
          expense.paidInstallmentCount=expense.payments.length;
          if(paymentMethod==="transfer")syntheticBankTransactions.unshift({id:"qa-bank-expense-"+payment.id,bankAccountId,currency,direction:"outflow",amount,source:"operating_expense",sourceId:payment.id,createdAt:new Date().toISOString()});
          sendJson(response,201,{success:true,payment:structuredClone(payment),expense:structuredClone(expense)});
        } catch(error) {
          sendJson(response,400,{message:error instanceof Error?error.message:"Abono sintético inválido."});
        }
        return;
      }
      if (request.method === "DELETE" && syntheticExpenseMatch) {
        if (!isSyntheticAdminRequest(request)) { sendJson(response, 401, { message: "Sesión sintética requerida." }); return; }
        const id = decodeURIComponent(syntheticExpenseMatch[1]);
        const index = syntheticOperatingExpenses.findIndex(item=>item.id===id);
        if(index<0){sendJson(response,404,{message:"El gasto sintético no existe."});return;}
        if(syntheticOperatingExpenses[index].payments?.length) { sendJson(response,409,{message:"No se puede eliminar un gasto con abonos registrados."}); return; }
        syntheticOperatingExpenses.splice(index,1);
        sendJson(response,200,{success:true,deleted:true});
        return;
      }

      // Sales and their inventory effects are held only in this local preview process.
      // These handlers mirror the Admin API for browser QA; no Neon or R2 calls occur.
      const creditPaymentMatch = pathname.match(/^\/api\/admin\/sales\/orders\/([^/]+)\/payments$/u);
      if (request.method === "POST" && creditPaymentMatch) {
        if (!isSyntheticAdminRequest(request)) { sendJson(response, 401, { message: "Sesión sintética requerida." }); return; }
        try {
          const payload = await readJsonBody(request);
          const order = syntheticSaleOrders.find(item => String(item.id) === creditPaymentMatch[1]);
          if (!order) throw new TypeError("La cuenta de crédito no existe.");
          if (order.paymentType !== "credit") throw new TypeError("Solo se pueden registrar abonos en ventas al crédito.");
          const rawPayments = Array.isArray(payload.payments)
            ? payload.payments
            : [{ amount: payload.amount, paymentMethod: payload.paymentMethod }];
          if (rawPayments.length < 1 || rawPayments.length > 5) throw new TypeError("Un abono admite entre 1 y 5 formas de pago.");
          const payments = rawPayments.map((raw, index) => {
            const amount = Number(raw?.amount);
            if (!Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) !== amount * 100) {
              throw new TypeError("Cada forma de pago debe tener un importe mayor que cero.");
            }
            const paymentMethod = String(raw.paymentMethod || raw.method || "cash");
            if (!["cash", "transfer", "card", "other"].includes(paymentMethod)) throw new TypeError("La forma de pago no es válida.");
            return { amount, paymentMethod };
          });
          const amount = Math.round(payments.reduce((sum, payment) => sum + payment.amount, 0) * 100) / 100;
          if (!Number.isFinite(amount) || amount <= 0) throw new TypeError("El abono debe ser un importe mayor que cero.");
          if (amount > order.balance) throw new TypeError("El abono no puede superar el saldo pendiente de " + order.balance + " " + order.currency);
          const paidAt = String(payload.paidAt || "");
          if (!/^\d{4}-\d{2}-\d{2}$/u.test(paidAt) || new Date(paidAt + "T12:00:00Z").toISOString().slice(0, 10) !== paidAt || paidAt < order.soldAt) throw new TypeError("La fecha del abono no es válida.");
          const rows = payments.map(payment => ({
            id: "qa-payment-" + (++syntheticPaymentSequence),
            amount: payment.amount,
            currency: order.currency,
            paymentMethod: payment.paymentMethod,
            paymentKind: "installment",
            paidAt
          }));
          order.paid = Math.round((order.paid + amount) * 100) / 100;
          order.balance = Math.max(0, Math.round((order.total - order.paid) * 100) / 100);
          order.payments ||= [];
          order.payments.unshift(...rows);
          sendJson(response, 201, { success: true, order });
        } catch (error) { sendJson(response, 400, { message: error instanceof Error ? error.message : "Abono sintético inválido." }); }
        return;
      }

      const creditAdjustmentMatch = pathname.match(/^\/api\/admin\/sales\/orders\/([^/]+)\/adjustments$/u);
      if (request.method === "POST" && creditAdjustmentMatch) {
        if (!isSyntheticAdminRequest(request)) { sendJson(response, 401, { message: "Sesión sintética requerida." }); return; }
        try {
          const payload = await readJsonBody(request);
          const order = syntheticSaleOrders.find(item => String(item.id) === creditAdjustmentMatch[1]);
          if (!order) throw new TypeError("La venta no existe.");
          if (order.paymentType !== "credit") throw new TypeError("Solo se puede condonar el saldo de una venta al crédito.");
          const amount = Number(payload.amount);
          if (!Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) !== amount * 100) throw new TypeError("El importe a condonar no es válido.");
          if (amount > Number(order.balance || 0)) throw new TypeError("La condonación no puede superar el saldo pendiente.");
          const reason = String(payload.reason || "").trim().replace(/\s+/gu, " ");
          if (reason.length < 3 || reason.length > 300) throw new TypeError("Indicá un motivo de condonación de entre 3 y 300 caracteres.");
          const adjustedAt = String(payload.adjustedAt || "");
          if (!/^\d{4}-\d{2}-\d{2}$/u.test(adjustedAt) ||
              new Date(adjustedAt + "T12:00:00Z").toISOString().slice(0, 10) !== adjustedAt ||
              adjustedAt < String(order.soldAt || "")) throw new TypeError("La fecha de condonación no es válida.");
          const adjustment = {
            id: "qa-adjustment-" + (++syntheticPaymentSequence),
            adjustmentType: "waiver",
            amount,
            currency: order.currency,
            reason,
            adjustedAt,
            createdAt: new Date().toISOString()
          };
          order.waived = Math.round((Number(order.waived || 0) + amount) * 100) / 100;
          order.balance = Math.max(0, Math.round((Number(order.balance || 0) - amount) * 100) / 100);
          order.adjustments ||= [];
          order.adjustments.unshift(adjustment);
          sendJson(response, 201, { success: true, order });
        } catch (error) {
          sendJson(response, 400, { message: error instanceof Error ? error.message : "Condonación sintética inválida." });
        }
        return;
      }

      if (request.method === "POST" && pathname === "/api/admin/sales/orders") {
        if (!isSyntheticAdminRequest(request)) { sendJson(response, 401, { message: "Sesión sintética requerida." }); return; }
        try {
          const payload = await readJsonBody(request);
          if (!Array.isArray(payload.items) || payload.items.length < 1 || payload.items.length > 30) throw new TypeError("El carrito debe contener productos.");
          const paymentType = payload.paymentType === "credit" ? "credit" : "cash";
          const currency = String(payload.currency || "").toUpperCase();
          const customer = syntheticCustomers.find(item => item.id === String(payload.customerId || "") && item.isActive !== false);
          if (paymentType === "credit" && !customer) throw new TypeError("Seleccioná un cliente activo.");
          const items = payload.items.map(raw => {
            const product = syntheticProducts.find(item => String(item.id) === String(raw.productId));
            if (!product) throw new TypeError("Uno de los productos no existe.");
            const quantity = Number(raw.quantity);
            if (!Number.isSafeInteger(quantity) || quantity < 1) throw new TypeError("Cantidad inválida.");
            const productCurrency = String(product.purchaseCostCurrencyCode || product.price?.currency || "").toUpperCase();
            if (productCurrency !== currency) throw new TypeError("No se pueden mezclar monedas.");
            const stockBefore = Number(product.stockQuantity || 0);
            const stockDeducted = stockBefore >= quantity;
            if (!stockDeducted && product.attributes?.availability !== "on_order") throw new TypeError("Existencias insuficientes.");
            return { product, quantity, unitSalePrice: Number(raw.unitSalePrice ?? product.prices?.[currency] ?? product.price?.amount ?? 0), unitCost: Number(product.purchaseCost || 0), stockBefore, stockDeducted };
          });
          const subtotal = items.reduce((sum, item) => sum + item.unitSalePrice * item.quantity, 0);
          const perfumeItems = items.filter(item => item.product.categoryId === "perfumes");
          const perfumeUnits = perfumeItems.reduce((sum, item) => sum + item.quantity, 0);
          const perfumeSubtotal = perfumeItems.reduce((sum, item) => sum + item.unitSalePrice * item.quantity, 0);
          const discount = currency === "NIO" ? Math.min(perfumeSubtotal, Math.floor(perfumeUnits / 3) * 200 + (perfumeUnits % 3 === 2 ? 100 : 0)) : 0;
          const total = subtotal - discount;
          const paymentMethods = new Set(["cash", "transfer", "card", "other"]);
          const rawPayments = Array.isArray(payload.initialPayments)
            ? payload.initialPayments
            : (Number(payload.initialPayment || 0) > 0
              ? [{ amount: Number(payload.initialPayment), paymentMethod: payload.paymentMethod || "cash" }]
              : []);
          if (rawPayments.length > 5) throw new TypeError("Una venta admite hasta 5 formas de pago.");
          const initialPayments = rawPayments.map(raw => {
            const amount = Number(raw?.amount);
            if (!Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) !== amount * 100) throw new TypeError("Cada forma de pago inicial debe tener un importe mayor que cero.");
            const paymentMethod = String(raw.paymentMethod || raw.method || "cash");
            if (!paymentMethods.has(paymentMethod)) throw new TypeError("La forma de pago inicial no es válida.");
            return { amount, paymentMethod };
          });
          if (paymentType === "cash" && initialPayments.length === 0) initialPayments.push({ amount: total, paymentMethod: "cash" });
          const paid = Math.round(initialPayments.reduce((sum, payment) => sum + payment.amount, 0) * 100) / 100;
          if (!Number.isFinite(paid) || paid > total) throw new TypeError("La suma de las formas de pago no puede superar el total de la venta.");
          if (paymentType === "cash" && Math.abs(paid - total) > 0.005) throw new TypeError("Los pagos de contado deben cubrir el total de la venta.");
          const balance = Math.max(0, Math.round((total - paid) * 100) / 100);
          const dueDate = balance > 0 ? String(payload.dueDate || "") : null;
          if (balance > 0 && (!/^\d{4}-\d{2}-\d{2}$/u.test(dueDate) || dueDate < String(payload.soldAt || ""))) throw new TypeError("La fecha de vencimiento no es válida.");
          for (const item of items) if (item.stockDeducted) {
            item.product.stockQuantity = item.stockBefore - item.quantity;
            recordSyntheticStockMovement({ productId: item.product.id, productName: item.product.name, type: "sale", quantityChange: -item.quantity, quantityBefore: item.stockBefore, quantityAfter: item.product.stockQuantity, reason: "Salida por venta registrada", referenceId: "qa-order-" + (syntheticSaleOrderSequence + 1) });
          }
          const orderId = "qa-order-" + (++syntheticSaleOrderSequence);
          const order = {
            id: orderId, orderId,
            customerId: customer?.id || null, customerName: customer?.fullName || "",
            currency, paymentType, subtotal, discount, total, paid, balance, waived: 0, adjustments: [],
            totalRevenue: total, totalCost: items.reduce((sum,item)=>sum+item.unitCost*item.quantity,0),
            extraExpense: Number(payload.extraExpense || 0),
            netProfit: total-items.reduce((sum,item)=>sum+item.unitCost*item.quantity,0)-Number(payload.extraExpense||0),
            dueDate, soldAt: String(payload.soldAt || ""), notes: String(payload.notes || ""),
            itemCount: items.length,
            quantity: items.reduce((sum,item)=>sum+item.quantity,0),
            productName: items.map(item=>item.product.name+" × "+item.quantity).join(", "),
            isCredit: paymentType === "credit",
            payments: initialPayments.map(payment => ({
              id: "qa-payment-initial-" + (++syntheticPaymentSequence),
              amount: payment.amount,
              currency,
              paymentMethod: payment.paymentMethod,
              paymentKind: "initial",
              paidAt: String(payload.soldAt || "")
            }))
          };
          syntheticSaleOrders.unshift(order);
          sendJson(response, 201, { success: true, order });
        } catch (error) { sendJson(response, 400, { message: error instanceof Error ? error.message : "Pedido sintético inválido." }); }
        return;
      }

      if (request.method === "POST" && pathname === "/api/admin/sales") {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        try {
          const payload = await readJsonBody(request);
          const product = syntheticProducts.find(item => String(item.id) === String(payload.productId || ""));
          if (!product) throw new TypeError("Seleccioná un producto válido del inventario");
          const quantity = Number(payload.quantity);
          if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100000) throw new TypeError("La cantidad debe ser un entero mayor que cero");
          const currency = String(payload.currency || "").toUpperCase();
          const currencyDefinition = adminBootstrap.currencies.find(item => item.code === currency && item.enabled !== false);
          if (!currencyDefinition) throw new TypeError("Seleccioná una moneda habilitada");
          const productCurrency = String(product.purchaseCostCurrencyCode || product.price?.currency || Object.keys(product.prices || {})[0] || "").toUpperCase();
          if (currency !== productCurrency) throw new TypeError("La venta y el costo de compra deben usar la misma moneda registrada en el producto");
          const unitSalePrice = Number(payload.unitSalePrice);
          const unitCost = Number(product.purchaseCost);
          const extraExpense = Number(payload.extraExpense || 0);
          if (![unitSalePrice, unitCost, extraExpense].every(value => Number.isFinite(value) && value >= 0)) throw new TypeError("Los importes de la venta no son válidos");
          const soldAt = String(payload.soldAt || "");
          if (!/^\d{4}-\d{2}-\d{2}$/u.test(soldAt) || new Date(soldAt + "T12:00:00Z").toISOString().slice(0, 10) !== soldAt) throw new TypeError("La fecha de venta no es válida");
          const notes = String(payload.notes || "").trim();
          if (notes.length > 500) throw new TypeError("La nota admite hasta 500 caracteres");
          const stockBefore = Number(product.stockQuantity || 0);
          const stockDeducted = stockBefore >= quantity;
          if (!stockDeducted && product.attributes?.availability !== "on_order") throw new TypeError("Existencias insuficientes. Actualizá el stock o marcá el producto como bajo pedido");
          const sale = {
            id: "qa-sale-" + (++syntheticSaleSequence), productId: product.id, productName: product.name,
            quantity, currency, unitSalePrice, unitCost, extraExpense, stockDeducted, soldAt, notes
          };
          syntheticSales.unshift(sale);
          if (stockDeducted) {
            product.stockQuantity = stockBefore - quantity;
            recordSyntheticStockMovement({
              productId: product.id, productName: product.name, type: "sale",
              quantityChange: -quantity, quantityBefore: stockBefore, quantityAfter: product.stockQuantity,
              reason: "Salida por venta registrada", referenceId: sale.id
            });
          }
          sendJson(response, 201, { success: true, sale });
        } catch (error) {
          sendJson(response, 400, { message: error instanceof Error ? error.message : "Venta sintética inválida." });
        }
        return;
      }

      const syntheticSaleMatch = pathname.match(/^\/api\/admin\/sales\/([^/]+)$/u);
      if (request.method === "DELETE" && syntheticSaleMatch) {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        const saleId = decodeURIComponent(syntheticSaleMatch[1]);
        const saleIndex = syntheticSales.findIndex(item => item.id === saleId);
        if (saleIndex < 0) {
          sendJson(response, 404, { message: "La venta no existe." });
          return;
        }
        const [sale] = syntheticSales.splice(saleIndex, 1);
        if (sale.stockDeducted) {
          const product = syntheticProducts.find(item => String(item.id) === String(sale.productId));
          if (product) {
            const before = Number(product.stockQuantity || 0);
            product.stockQuantity = before + sale.quantity;
            recordSyntheticStockMovement({
              productId: product.id, productName: product.name, type: "sale_reversal",
              quantityChange: sale.quantity, quantityBefore: before, quantityAfter: product.stockQuantity,
              reason: "Reintegro por anulación de venta", referenceId: sale.id
            });
          }
        }
        sendJson(response, 200, { success: true, deleted: true });
        return;
      }

      // Storefront settings is also a synthetic, in-memory write; no Neon/R2 access.
      if (request.method === "PUT" && pathname === "/api/admin/storefront-settings") {
        if (!isSyntheticAdminRequest(request)) {
          sendJson(response, 401, { message: "Sesión sintética requerida." });
          return;
        }
        try {
          const payload = await readJsonBody(request);
          storefrontSettings = normalizeStorefrontSettings(payload);
          sendJson(response, 200, { success: true, settings: { ...storefrontSettings } });
        } catch (error) {
          sendJson(response, 400, {
            message: error instanceof Error ? error.message : "Configuración inválida."
          });
        }
        return;
      }

      if (request.method !== "GET" && request.method !== "HEAD") {
        sendJson(response, 405, { message: "Método no disponible en el laboratorio." });
        return;
      }
      if (pathname.startsWith("/api/admin/") &&
          !isSyntheticAdminRequest(request) &&
          !isSyntheticReadOnlyAdminRequest(request, pathname)) {
        sendJson(response, 401, { message: "Sesión sintética requerida." });
        return;
      }
      if (pathname === "/api/catalog") await sleep(65);
      if (pathname.startsWith("/api/admin/sales")) await sleep(55);
      const payload = apiResponse(pathname, url);
      if (payload) {
        sendJson(response, 200, payload);
        return;
      }
      sendJson(response, 404, { message: "Ruta no simulada en el laboratorio." });
      return;
    }

    let relative = pathname.startsWith("/") ? pathname.slice(1) : pathname;
    if (!relative || pathname.endsWith("/")) relative = join(relative, "index.html");
    const candidate = resolve(root, relative);
    if (!(candidate === root || candidate.startsWith(root + sep))) {
      sendJson(response, 403, { message: "Ruta fuera de la vista previa." });
      return;
    }
    const file = await realpath(candidate);
    if (!(file === root || file.startsWith(root + sep))) {
      sendJson(response, 403, { message: "Ruta fuera de la vista previa." });
      return;
    }
    const info = await stat(file);
    if (!info.isFile()) {
      sendJson(response, 404, { message: "Archivo no encontrado." });
      return;
    }
    response.writeHead(200, {
      "content-type": mime[extname(file).toLowerCase()] || "application/octet-stream",
      "content-length": info.size,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    });
    if (request.method === "HEAD") response.end();
    else createReadStream(file).pipe(response);
  } catch {
    if (!response.headersSent) sendJson(response, 404, { message: "Recurso no encontrado." });
    else response.destroy();
  }
});

server.listen(port, host, () => {
  process.stdout.write("Performance preview ready at http://" + host + ":" + port + " (root: " + root + ")" + String.fromCharCode(10));
});
