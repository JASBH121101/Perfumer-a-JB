import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createCatalogApplication } from "../src/application/catalog-application.mjs";
import { PostgresCatalogRepository } from "../src/platform/postgres-catalog-repository.mjs";

function cashRepository() {
  const currencies = [
    { code: "NIO", name: "Córdoba", minorUnit: 2, enabled: true },
    { code: "USD", name: "Dólar", minorUnit: 2, enabled: true },
  ];
  let session = null;
  let movements = [];
  return {
    currencies,
    async listProducts() { return []; },
    async listCategories() { return []; },
    async listFieldDefinitions() { return []; },
    async getCatalogSettings() { return {}; },
    async listBusinessContacts() { return []; },
    async listEnabledCurrencies() { return structuredClone(currencies); },
    async getCurrencySettings() { return { baseCurrency: "NIO", usdToNioRate: 36.5 }; },
    async getCashRegisterState() {
      if (!session) return { currencies: structuredClone(currencies), session: null, cashMovements: [] };
      const cashMovements = structuredClone(movements);
      const balances = session.balances.map(balance => {
        const rows = movements.filter(row => row.currency === balance.currency);
        const cashIn = rows.filter(row => row.direction === "inflow").reduce((sum,row)=>sum+row.amount,0);
        const cashOut = rows.filter(row => row.direction === "outflow").reduce((sum,row)=>sum+row.amount,0);
        const expected = balance.opening + cashIn - cashOut;
        return {
          ...balance, cashIn, cashOut, expected,
          closing: session.status === "closed" ? balance.closing : null,
          difference: session.status === "closed" ? balance.closing - expected : null,
        };
      });
      return { currencies: structuredClone(currencies), session: { ...structuredClone(session), balances }, cashMovements };
    },
    async openCashRegisterSession(input) {
      if (session?.status === "open") return null;
      session = {
        id: input.id, status: "open", openedAt: "2026-12-03T12:00:00.000Z", closedAt: null,
        openingNote: input.note, closingNote: "",
        balances: input.openingBalances.map(row => ({
          currency: row.currency, minorUnit: 2, opening: row.amountMinor / 100, closing: null,
        })),
      };
      movements = [];
      return this.getCashRegisterState();
    },
    async createCashRegisterMovement(input) {
      if (session?.status !== "open") return null;
      movements.push({
        source: "manual", direction: input.direction, currency: input.currency,
        amount: input.amountMinor / 100, reason: input.reason, id: input.id,
      });
      return this.getCashRegisterState();
    },
    async closeCashRegisterSession(input) {
      if (session?.status !== "open" || session.id !== input.id) return null;
      const counts = new Map(input.closingBalances.map(row => [row.currency,row.amountMinor/100]));
      for (const balance of session.balances) balance.closing = counts.get(balance.currency);
      session.status = "closed";
      session.closedAt = "2026-12-03T20:00:00.000Z";
      session.closingNote = input.note;
      return this.getCashRegisterState();
    },
  };
}

test("cash register opens with physical balances separated by enabled currency", async () => {
  const repository = cashRepository();
  let sequence = 0;
  const app = createCatalogApplication({ repository, idFactory: () => "cash-id-" + (++sequence) });
  const result = await app.openCashRegisterSession({
    openingBalances: { NIO: "1000.00", USD: "25.50" },
    note: "Fondo inicial",
  });
  assert.equal(result.session.status, "open");
  assert.equal(result.session.balances.find(item=>item.currency==="NIO").opening, 1000);
  assert.equal(result.session.balances.find(item=>item.currency==="USD").opening, 25.5);
  assert.equal(result.session.openingNote, "Fondo inicial");
});

test("cash register refuses a second open session and invalid opening amounts", async () => {
  const app = createCatalogApplication({ repository: cashRepository(), idFactory: () => "cash-id" });
  await assert.rejects(() => app.openCashRegisterSession({
    openingBalances: { NIO: -1, USD: 0 },
  }), /importe de NIO/u);
  await assert.rejects(() => app.openCashRegisterSession({
    openingBalances: { NIO: 1, EUR: 0 },
  }), /EUR no está habilitada/u);
  await assert.rejects(() => app.openCashRegisterSession({
    openingBalances: { NIO: 10 },
  }), /Falta el importe de USD/u);
  await app.openCashRegisterSession({ openingBalances: { NIO: 10, USD: 0 } });
  await assert.rejects(() => app.openCashRegisterSession({
    openingBalances: { NIO: 20, USD: 0 },
  }), /Ya existe una caja abierta/u);
});

test("manual cash-in and cash-out change the physical expected amount but remain non-accounting adjustments", async () => {
  const repository = cashRepository();
  let sequence = 0;
  const app = createCatalogApplication({ repository, idFactory: () => "cash-id-" + (++sequence) });
  await app.openCashRegisterSession({ openingBalances: { NIO: 1000, USD: 20 } });
  await app.recordCashRegisterMovement({
    direction: "inflow", currency: "NIO", amount: 100, reason: "Cambio recibido",
  });
  await app.recordCashRegisterMovement({
    direction: "outflow", currency: "USD", amount: 5, reason: "Retiro para caja chica",
  });
  const state = await app.getCashRegisterState();
  assert.equal(state.session.balances.find(item=>item.currency==="NIO").expected, 1100);
  assert.equal(state.session.balances.find(item=>item.currency==="USD").expected, 15);
  assert.equal(state.cashMovements.length, 2);
  assert.equal(state.cashMovements.every(item=>item.source==="manual"), true);
});

test("cash register validates manual movements and requires an open session", async () => {
  const app = createCatalogApplication({ repository: cashRepository() });
  await assert.rejects(() => app.recordCashRegisterMovement({
    direction: "inflow", currency: "NIO", amount: 10, reason: "Entrada",
  }), /Abrí una sesión/u);
  await app.openCashRegisterSession({ openingBalances: { NIO: 100, USD: 10 } });
  await assert.rejects(() => app.recordCashRegisterMovement({
    direction: "transfer", currency: "NIO", amount: 10, reason: "Entrada",
  }), /si el efectivo entra o sale/u);
  await assert.rejects(() => app.recordCashRegisterMovement({
    direction: "inflow", currency: "EUR", amount: 10, reason: "Entrada",
  }), /moneda incluida/u);
  await assert.rejects(() => app.recordCashRegisterMovement({
    direction: "outflow", currency: "NIO", amount: 0, reason: "Retiro",
  }), /mayor que cero/u);
  await assert.rejects(() => app.recordCashRegisterMovement({
    direction: "outflow", currency: "NIO", amount: 1, reason: "x",
  }), /motivo/u);
});

test("cash closing stores physical count and calculates surplus or shortage per currency", async () => {
  const repository = cashRepository();
  const app = createCatalogApplication({ repository, idFactory: () => "cash-close-id" });
  await app.openCashRegisterSession({ openingBalances: { NIO: 1000, USD: 20 } });
  await app.recordCashRegisterMovement({ direction: "inflow", currency: "NIO", amount: 100, reason: "Cambio" });
  await app.recordCashRegisterMovement({ direction: "outflow", currency: "USD", amount: 5, reason: "Retiro" });
  const result = await app.closeCashRegisterSession({
    closingBalances: { NIO: 1090, USD: 15 }, note: "Arqueo al cierre",
  });
  assert.equal(result.session.status, "closed");
  assert.equal(result.session.closingNote, "Arqueo al cierre");
  assert.equal(result.session.balances.find(item=>item.currency==="NIO").expected, 1100);
  assert.equal(result.session.balances.find(item=>item.currency==="NIO").closing, 1090);
  assert.equal(result.session.balances.find(item=>item.currency==="NIO").difference, -10);
  assert.equal(result.session.balances.find(item=>item.currency==="USD").difference, 0);
  await assert.rejects(() => app.closeCashRegisterSession({
    closingBalances: { NIO: 0, USD: 0 },
  }), /No hay una sesión/u);
});

test("cash session migration and Admin UI expose opening, close and currency-separated count controls", () => {
  const migration = readFileSync(new URL("../migrations/0015_cash_register_sessions.sql", import.meta.url), "utf8");
  const html = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
  const worker = readFileSync(new URL("../src/worker/index.mjs", import.meta.url), "utf8");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS cash_register_sessions/u);
  assert.match(migration, /idx_cash_register_one_open_session/u);
  assert.match(migration, /cash_register_session_balances/u);
  assert.match(migration, /cash_register_movements/u);
  assert.match(html, /id="cash-register-open-form"/u);
  assert.match(html, /id="cash-register-close-form"/u);
  assert.match(html, /id="cash-register-adjustment-form"/u);
  assert.match(html, /Transferencias y tarjetas quedan fuera/u);
  assert.match(worker, /\/api\/admin\/cash-register\/session/u);
  assert.match(worker, /\/api\/admin\/cash-register\/open/u);
  assert.match(worker, /\/api\/admin\/cash-register\/close/u);
  assert.match(worker, /\/api\/admin\/cash-register\/movements/u);
});

test("Postgres cash register reads only physical cash events and persists the close snapshot atomically", async () => {
  const calls=[];
  let sessionRow=null;
  let balanceRows=[];
  const eventRows=[
    {source:"sale",direction:"inflow",currency_code:"NIO",event_count:2,amount_minor:25000},
    {source:"operating_expense",direction:"outflow",currency_code:"NIO",event_count:1,amount_minor:10000},
    {source:"purchase",direction:"outflow",currency_code:"USD",event_count:1,amount_minor:500},
  ];
  const database={
    prepare(sql){
      let values=[];
      return {
        bind(...items){values=items;return this;},
        async first(){
          calls.push({kind:"first",sql,values});
          if(sql.includes("INSERT INTO cash_register_sessions")){
            sessionRow={id:"db-cash-1",status:"open",opened_at:"2026-12-03T12:00:00.000Z",closed_at:null,opening_note:"Apertura",closing_note:""};
            balanceRows=[
              {currency_code:"NIO",currency_name:"Córdoba",minor_unit:2,opening_minor:100000,closing_minor:null,expected_minor:null,difference_minor:null},
              {currency_code:"USD",currency_name:"Dólar",minor_unit:2,opening_minor:2000,closing_minor:null,expected_minor:null,difference_minor:null},
            ];
            return {id:"db-cash-1"};
          }
          if(sql.includes("INSERT INTO cash_register_movements")) return {id:"db-manual-1"};
          if(sql.includes("WITH closed AS")){
            sessionRow={...sessionRow,status:"closed",closed_at:"2026-12-03T20:00:00.000Z",closing_note:"Arqueo"};
            balanceRows=[
              {...balanceRows[0],closing_minor:115000,expected_minor:115000,difference_minor:0},
              {...balanceRows[1],closing_minor:1500,expected_minor:1500,difference_minor:0},
            ];
            return {id:"db-cash-1"};
          }
          if(sql.includes("FROM cash_register_sessions"))return sessionRow;
          return null;
        },
        async all(){
          calls.push({kind:"all",sql,values});
          if(sql.includes("FROM cash_register_session_balances"))return {success:true,results:balanceRows};
          if(sql.includes("WITH cash_events"))return {success:true,results:eventRows};
          if(sql.includes("FROM currencies"))return {success:true,results:[
            {code:"NIO",name:"Córdoba",minor_unit:2,enabled:true},
            {code:"USD",name:"Dólar",minor_unit:2,enabled:true},
          ]};
          return {success:true,results:[]};
        },
        async run(){calls.push({kind:"run",sql,values});return {success:true,meta:{changes:1}};}
      };
    },
    async batch(){return [];}
  };
  const repository=new PostgresCatalogRepository(database,{clock:()=>new Date("2026-12-03T20:00:00.000Z")});
  const opened=await repository.openCashRegisterSession({
    id:"db-cash-1",note:"Apertura",
    openingBalances:[{currency:"NIO",amountMinor:100000},{currency:"USD",amountMinor:2000}]
  });
  assert.equal(opened.session.status,"open");
  assert.equal(opened.session.balances.find(row=>row.currency==="NIO").expected,1150);
  assert.equal(opened.session.balances.find(row=>row.currency==="USD").expected,15);
  const openSql=calls.find(call=>call.sql.includes("INSERT INTO cash_register_sessions"));
  assert.match(openSql.sql,/ON CONFLICT DO NOTHING/u);
  assert.deepEqual(JSON.parse(openSql.values.at(-1)),[
    {currency_code:"NIO",opening_minor:100000},{currency_code:"USD",opening_minor:2000}
  ]);

  const movement=await repository.createCashRegisterMovement({
    id:"db-manual-1",direction:"outflow",currency:"NIO",amountMinor:500,
    reason:"Retiro",notes:"Cambio"
  });
  assert.equal(movement.session.status,"open");
  const closeSqlExpected = `p.payment_method = 'cash'`;
  const closed=await repository.closeCashRegisterSession({
    id:"db-cash-1",note:"Arqueo",
    closingBalances:[{currency:"NIO",amountMinor:115000},{currency:"USD",amountMinor:1500}]
  });
  assert.equal(closed.session.status,"closed");
  assert.equal(closed.session.balances.find(row=>row.currency==="NIO").difference,0);
  const closeCall=calls.find(call=>call.sql.includes("WITH closed AS"));
  assert.match(closeCall.sql,/UPDATE cash_register_sessions[\s\S]*status = 'closed'/u);
  assert.ok(closeCall.sql.includes(closeSqlExpected));
  assert.match(closeCall.sql,/pp.payment_method = 'cash'/u);
  assert.match(closeCall.sql,/ep.payment_method = 'cash'/u);
  assert.match(closeCall.sql,/e.payment_schedule_enabled = false[\s\S]*e.payment_method = 'cash'/u);
  assert.match(closeCall.sql,/cash_register_movements/u);
  assert.match(closeCall.sql,/closing_minor - calculated.expected_minor|difference_minor = calculated.closing_minor - calculated.expected_minor/u);
});

test("cash state normalizes PostgreSQL timestamp Date objects before binding them back to timestamptz queries", async () => {
  const openedAt = new Date("2026-12-11T22:46:57.771Z");
  const now = new Date("2026-12-11T22:50:00.000Z");
  const calls = [];
  const database = {
    prepare(sql) {
      let values = [];
      return {
        bind(...items) { values = items; return this; },
        async first() {
          calls.push({ kind: "first", sql, values });
          if (sql.includes("FROM cash_register_sessions")) return {
            id: "cash-date-session", status: "open", opened_at: openedAt, closed_at: null,
            opening_note: "", closing_note: "",
          };
          return null;
        },
        async all() {
          calls.push({ kind: "all", sql, values });
          if (sql.includes("FROM currencies")) return { success: true, results: [
            { code: "NIO", name: "Córdoba", minor_unit: 2 },
            { code: "USD", name: "Dólar", minor_unit: 2 },
          ] };
          if (sql.includes("FROM cash_register_session_balances")) return { success: true, results: [
            { currency_code: "NIO", currency_name: "Córdoba", minor_unit: 2, opening_minor: 497628, closing_minor: null, expected_minor: null, difference_minor: null },
            { currency_code: "USD", currency_name: "Dólar", minor_unit: 2, opening_minor: 0, closing_minor: null, expected_minor: null, difference_minor: null },
          ] };
          if (sql.includes("WITH cash_events")) return { success: true, results: [] };
          return { success: true, results: [] };
        },
        async run() { return { success: true, meta: { changes: 1 } }; },
      };
    },
    async batch() { return []; },
  };
  const repository = new PostgresCatalogRepository(database, { clock: () => now });
  const state = await repository.getCashRegisterState();
  const eventQuery = calls.find(call => call.sql.includes("WITH cash_events"));
  const openedAtIso = openedAt.toISOString();
  const nowIso = now.toISOString();
  assert.equal(state.session.openedAt, openedAtIso);
  assert.deepEqual(eventQuery.values, [
    openedAtIso, nowIso, openedAtIso, nowIso, openedAtIso, nowIso,
    openedAtIso, nowIso, "cash-date-session", openedAtIso, nowIso,
  ]);
});
