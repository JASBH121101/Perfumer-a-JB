import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  DuplicateAutomationWebhookEventError,
  PostgresAutomationRepository,
} from "../src/platform/postgres-automation-repository.mjs";

function rows(results) {
  return { success: true, results };
}

function fakeDatabase({ batchResults, firstResult = null } = {}) {
  const batches = [];
  const statements = [];
  const prepared = [];
  const db = {
    batches,
    statements,
    prepared,
    prepare(sql) {
      const statement = {
        sql,
        values: [],
        bind(...values) { this.values = values; return this; },
        async first() { return firstResult; },
        async all() { return rows([]); },
        async run() { statements.push({ sql, values: this.values }); return { success: true, meta: { changes: 1 } }; },
      };
      prepared.push(statement);
      return statement;
    },
    async batch(batchStatements, { validateResults } = {}) {
      const snapshot = batchStatements.map(item => ({ sql: item.sql, values: item.values }));
      batches.push(snapshot);
      const results = batchResults ?? batchStatements.map((statement, index) => {
        if (index === 0) return rows([{ id: "webhook-1" }]);
        if (index === 1) return rows([{ id: "conversation-1", mode: "automatic", status: "open" }]);
        if (statement.sql.includes("RETURNING id, conversation_id")) {
          return rows([{ id: "message-1", conversation_id: "conversation-1" }]);
        }
        if (statement.sql.includes("RETURNING id")) return rows([{ id: "webhook-1" }]);
        return rows([{}]);
      });
      if (typeof validateResults === "function") await validateResults(results);
      return results;
    },
  };
  return db;
}

function inboundMessage() {
  return {
    channel: "whatsapp",
    externalContactId: "50588880000",
    externalMessageId: "wamid.1",
    contactName: "Nombre privado",
    text: "Texto privado del cliente",
    messageType: "text",
    timestamp: "2026-12-25T18:00:00.000Z",
    phoneNumberId: "phone-1",
  };
}

test("inbound persistence claims an event idempotently and stores a normalized conversation message", async () => {
  const db = fakeDatabase();
  const repository = new PostgresAutomationRepository(db, {
    clock: () => new Date("2026-12-25T18:00:01.000Z"),
    idFactory: (() => { let n = 0; return () => "generated-" + (++n); })(),
  });
  const result = await repository.beginInboundMessage({
    message: inboundMessage(),
    payloadSha256: "a".repeat(64),
  });
  assert.equal(result.duplicate, false);
  assert.equal(result.webhookEventId, "webhook-1");
  assert.equal(result.conversationId, "conversation-1");
  assert.equal(result.messageId, "message-1");
  assert.equal(db.batches[0].length, 3);
  assert.match(db.batches[0][0].sql, /ON CONFLICT\(channel, provider_event_id\) DO UPDATE/u);
  assert.match(db.batches[0][1].sql, /ON CONFLICT\(channel, external_contact_id\) DO UPDATE/u);
  assert.match(db.batches[0][2].sql, /ON CONFLICT\(channel, external_message_id\) WHERE external_message_id IS NOT NULL DO NOTHING/u);
  assert.equal(db.batches[0].some(statement => statement.values.includes("Texto privado del cliente")), true);
});

test("a duplicate provider event is acknowledged without creating another conversation message", async () => {
  const db = fakeDatabase({
    batchResults: [rows([]), rows([{ id: "conversation-1" }]), rows([{ id: "message-1" }])],
  });
  const repository = new PostgresAutomationRepository(db);
  const result = await repository.beginInboundMessage({
    message: inboundMessage(),
    payloadSha256: "b".repeat(64),
    receivedAt: "2026-12-25T18:00:02.000Z",
  });
  assert.deepEqual(result, { duplicate: true });
  assert.equal(db.batches.length, 1);
});

test("a failed event can resume its already-persisted inbound message on Meta retry", async () => {
  const db = fakeDatabase({
    batchResults: [rows([{ id: "webhook-1" }]), rows([{ id: "conversation-1", mode: "automatic", status: "open" }]), rows([])],
    firstResult: { id: "message-existing", conversation_id: "conversation-1" },
  });
  const repository = new PostgresAutomationRepository(db);
  const result = await repository.beginInboundMessage({
    message: inboundMessage(),
    payloadSha256: "c".repeat(64),
    receivedAt: "2026-12-25T18:00:03.000Z",
  });
  assert.equal(result.duplicate, false);
  assert.equal(result.messageId, "message-existing");
  assert.match(db.batches[0][0].sql, /processing_status = 'failed'/u);
});

test("handoff persistence pauses automation and stores an alert without customer PII", async () => {
  const db = fakeDatabase();
  const repository = new PostgresAutomationRepository(db, {
    clock: () => new Date("2026-12-25T18:01:00.000Z"),
    idFactory: (() => { let n = 0; return () => "outbound-" + (++n); })(),
  });
  const result = await repository.finishInboundMessage({
    record: {
      webhookEventId: "webhook-1",
      conversationId: "conversation-1",
      messageId: "message-1",
      channel: "whatsapp",
      externalContactId: "50588880000",
    },
    decision: { status: "needs_human", action: "handoff", handoff: true, intent: "complaint", reason: "intent_requires_human" },
    alert: true,
    processedAt: "2026-12-25T18:01:00.000Z",
  });
  assert.equal(result.handoff, true);
  assert.equal(result.alertQueued, true);
  const statements = db.batches[0];
  assert.match(statements[1].sql, /mode = CASE WHEN \? = 1 THEN 'manual'/u);
  const alertStatement = statements.find(item => item.sql.includes("INSERT INTO automation_admin_alert_events"));
  assert.ok(alertStatement);
  assert.equal(alertStatement.values.includes("50588880000"), false);
  assert.equal(alertStatement.values.includes("Nombre privado"), false);
  assert.equal(alertStatement.values.includes("Texto privado del cliente"), false);
});

test("automatic replies enter the transactional outbox and are not marked as sent", async () => {
  const db = fakeDatabase();
  const repository = new PostgresAutomationRepository(db, {
    clock: () => new Date("2026-12-25T18:01:00.000Z"),
    idFactory: (() => { let n = 0; return () => "outbound-" + (++n); })(),
  });
  const result = await repository.finishInboundMessage({
    record: {
      webhookEventId: "webhook-1",
      conversationId: "conversation-1",
      messageId: "message-1",
      channel: "whatsapp",
      externalContactId: "50588880000",
    },
    decision: { status: "ready", action: "send_reply", handoff: false, intent: "greeting", reply: "¡Hola!" },
    alert: false,
    replyAllowed: true,
    processedAt: "2026-12-25T18:01:00.000Z",
  });
  assert.equal(result.replyQueued, true);
  const outbox = db.batches[0].find(item => item.sql.includes("INSERT INTO automation_outbox"));
  assert.ok(outbox);
  assert.match(outbox.sql, /'pending'/u);
  assert.match(outbox.sql, /'queued'/u);
  assert.match(outbox.sql, /ON CONFLICT\(message_id\) WHERE message_id IS NOT NULL DO NOTHING/u);
  assert.equal(outbox.values.includes("¡Hola!"), true);
  assert.match(db.batches[0].at(-1).sql, /processing_status = 'processing' RETURNING id/u);
});

test("a concurrent worker cannot commit a reply after another worker finalized the event", async () => {
  const db = fakeDatabase({
    batchResults: [
      rows([{ id: "message-1" }]),
      rows([{ id: "conversation-1" }]),
      rows([{ id: "outbox-1" }]),
      rows([]),
    ],
  });
  const repository = new PostgresAutomationRepository(db);
  await assert.rejects(
    repository.finishInboundMessage({
      record: {
        webhookEventId: "webhook-1",
        conversationId: "conversation-1",
        messageId: "message-1",
        channel: "whatsapp",
        externalContactId: "50588880000",
      },
      decision: { status: "ready", action: "send_reply", handoff: false, intent: "greeting", reply: "¡Hola!" },
      replyAllowed: true,
      processedAt: "2026-12-25T18:01:00.000Z",
    }),
    DuplicateAutomationWebhookEventError,
  );
  assert.equal(db.batches.length, 1);
  assert.equal(db.batches[0].length, 4);
  assert.match(db.batches[0].at(-1).sql, /RETURNING id/u);
});

test("a closed messaging window cannot enqueue an automated customer reply", async () => {
  const db = fakeDatabase();
  const repository = new PostgresAutomationRepository(db);
  const result = await repository.finishInboundMessage({
    record: {
      webhookEventId: "webhook-1",
      conversationId: "conversation-1",
      messageId: "message-1",
      channel: "messenger",
      externalContactId: "contact-1",
    },
    decision: { status: "needs_human", action: "handoff", handoff: true, intent: "greeting", reason: "messaging_window_closed" },
    alert: true,
    replyAllowed: false,
    processedAt: "2026-12-25T18:01:00.000Z",
  });
  assert.equal(result.replyQueued, false);
  assert.equal(db.batches[0].some(item => item.sql.includes("INSERT INTO automation_outbox")), false);
});

test("Admin alert outbox returns only due pending rows and supports safe dispatch completion", async () => {
  const db = fakeDatabase();
  const repository = new PostgresAutomationRepository(db, {
    clock: () => new Date("2026-12-25T18:02:00.000Z"),
  });
  const pending = await repository.listPendingAdminAlertEvents({
    now: "2026-12-25T18:02:00.000Z",
    limit: 17,
  });
  assert.deepEqual(pending, []);
  assert.match(db.prepared.at(-1).sql, /dispatch_status IN \('pending', 'failed'\)/u);
  assert.match(db.prepared.at(-1).sql, /dispatch_status = 'processing' AND lease_expires_at <= \?/u);
  assert.match(db.prepared.at(-1).sql, /FOR UPDATE SKIP LOCKED/u);
  assert.match(db.prepared.at(-1).sql, /UPDATE automation_admin_alert_events AS alert SET/u);
  assert.deepEqual(db.prepared.at(-1).values, [
    "2026-12-25T18:02:00.000Z",
    "2026-12-25T18:02:00.000Z",
    17,
    "2026-12-25T18:07:00.000Z",
  ]);

  assert.equal(await repository.markAdminAlertDispatched("alert-1", "2026-12-25T18:02:01.000Z"), true);
  assert.match(db.statements.at(-1).sql, /dispatch_status = 'dispatched'/u);
  assert.match(db.statements.at(-1).sql, /lease_expires_at = NULL/u);
  assert.match(db.statements.at(-1).sql, /dispatch_status = 'processing'/u);
  assert.deepEqual(db.statements.at(-1).values, ["2026-12-25T18:02:01.000Z", "alert-1"]);
});

test("Admin alert outbox increments retry attempts and dead-letters after the configured maximum", async () => {
  const db = fakeDatabase();
  const repository = new PostgresAutomationRepository(db);
  assert.equal(await repository.markAdminAlertRetry("alert-2", {
    failedAt: "2026-12-25T18:02:00.000Z",
    nextAttemptAt: "2026-12-25T18:03:00.000Z",
    errorCode: "notification_persistence_failed",
    maxAttempts: 8,
  }), true);
  assert.match(db.statements[0].sql, /attempts = attempts \+ 1/u);
  assert.match(db.statements[0].sql, /THEN 'dead_letter' ELSE 'failed'/u);
  assert.match(db.statements[0].sql, /lease_expires_at = NULL/u);
  assert.match(db.statements[0].sql, /dispatch_status = 'processing'/u);
  assert.deepEqual(db.statements[0].values, [
    8,
    "2026-12-25T18:03:00.000Z",
    "notification_persistence_failed",
    "alert-2",
  ]);
});


test("Automation Engine migration indexes every referencing foreign-key column", async () => {
  const migration = await readFile(new URL("../migrations/0044_maison_jb_automation_engine.sql", import.meta.url), "utf8");
  const requiredIndexes = [
    ["idx_automation_flows_created_by", "automation_flows", "created_by"],
    ["idx_automation_conversations_assigned_admin", "automation_conversations", "assigned_admin_id"],
    ["idx_automation_messages_rule", "automation_messages", "rule_id"],
    ["idx_automation_outbox_conversation", "automation_outbox", "conversation_id"],
    ["idx_automation_flow_runs_flow", "automation_flow_runs", "flow_id"],
    ["idx_automation_flow_runs_conversation", "automation_flow_runs", "conversation_id"],
    ["idx_automation_flow_runs_trigger_message", "automation_flow_runs", "trigger_message_id"],
    ["idx_automation_admin_alert_events_conversation", "automation_admin_alert_events", "conversation_id"],
    ["idx_automation_admin_alert_events_message", "automation_admin_alert_events", "message_id"],
  ];

  for (const [index, table, column] of requiredIndexes) {
    const statement = new RegExp(
      "CREATE INDEX IF NOT EXISTS " + index + "\\s+ON " + table + "\\s*\\(" + column + "\\)",
      "u"
    );
    assert.match(migration, statement, index + " must support the " + table + "." + column + " foreign key");
  }
});
