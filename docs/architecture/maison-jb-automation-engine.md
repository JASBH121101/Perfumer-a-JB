# MAISON JB Automation Engine

## Product decision

The engine is a first-party, deterministic conversation automation service for MAISON JB. It supports WhatsApp and Facebook Messenger through Meta's official APIs. It uses no external LLM, no OpenAI API and no inference billing.

Operating mode is **automatic with manual takeover**:
- Conversations start in automatic mode.
- An administrator can take over a conversation; while mode is `manual`, no automated reply is emitted.
- Pausing automation also blocks replies.
- Complaints, refund/warranty requests, payment proofs and explicit requests for a person are escalated.
- The administrator can return a conversation to automatic mode explicitly.

## Target architecture

```text
WhatsApp Cloud API ─┐
                   ├─> Meta Webhook Gateway (Cloudflare Worker)
Messenger Platform ┘          |
                              v
                    Signature + challenge validation
                              |
                              v
                    Idempotency / event ledger
                              |
                              v
                    Conversation normalizer
                              |
                              v
                    Deterministic Rule Engine
                    |          |            |
                 Catalog     Business     Human
                 lookup      settings      handoff
                    |          |            |
                    └───── Decision ───────┘
                              |
                              v
                    PostgreSQL transactional outbox
                              |
                              v
                    Channel adapter / Graph API
                              |
                              v
                    Delivery status + audit trail

Admin panel:
  unified inbox | conversation ownership | manual takeover
  rule manager | visual flow canvas | run history | channel status
```

## Technology boundaries

- **Cloudflare Worker:** webhook verification, API boundary, Meta Graph API adapters.
- **Cloudflare Queues:** buffer inbound webhooks and outbound delivery attempts. Use a dead-letter queue and explicit acknowledgements; delivery is at-least-once, so message IDs and outbox IDs must be idempotent.
- **Cloudflare Workflows:** durable multi-step processes (follow-up, approval, order handoff, scheduled wait/resume). Do not use Workflows for every simple keyword match.
- **Neon PostgreSQL:** source of truth for connections metadata, flows, rules, conversations, messages, webhook deduplication, flow runs and transactional outbox.
- **Existing catalog repositories:** authoritative source for product names, public prices, availability and descriptions. The automation engine must not maintain a second product or stock ledger.
- **Existing Admin authentication/RBAC:** owner/staff access. Tokens, app secrets and page access tokens are Worker secrets, never SQL fields or browser storage.

## Deterministic decision contract

The rule engine normalizes accents and punctuation, detects a finite set of intents, sorts custom rules by priority and applies channel/intent/keyword constraints. Templates interpolate allow-listed data paths only; they never execute JavaScript.

Built-in intents:
- greeting
- price and availability
- availability
- product information
- recommendation
- delivery
- payment methods
- business hours
- location
- complaint
- payment proof
- human request
- unknown

Rules are fallback-safe:
- A missing product match asks for the exact product name.
- Multiple product matches ask the customer to choose.
- A missing price or stock value escalates instead of inventing data.
- A product with zero stock is described as unavailable; exact stock quantity is not exposed.
- Sensitive intents route to a human.
- Unknown intents request clarification; repeated ambiguity can be escalated by a configurable rule.

## Channel policy and delivery

- Webhook POST bodies must be authenticated with Meta's `X-Hub-Signature-256` HMAC before parsing or storing.
- GET verification must compare the configured verify token and return the challenge only on a valid subscription request.
- Store provider message IDs and deduplicate before creating a conversation message.
- Store only provider account/page/phone-number identifiers in PostgreSQL. Keep `META_APP_SECRET`, `META_VERIFY_TOKEN`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `MESSENGER_PAGE_ACCESS_TOKEN`, and app configuration in Cloudflare Worker secrets/vars.
- Respect each channel's messaging window, template rules, consent and opt-out requirements. A manual takeover does not bypass Meta policy.
- The outbox records intended delivery before the network call. Retries must use the same outbox ID and avoid duplicate customer-visible sends where the provider supports idempotency.

## Phased implementation

### Phase 1 — committed foundation
- Deterministic intent and rule engine.
- Meta webhook challenge/signature helpers and inbound event normalizers.
- PostgreSQL schema for channels, flows, rules, conversations, messages, webhook events, outbox and flow runs.
- Contract tests for safe replies, handoff, idempotency inputs and both Meta payload families.

### Phase 2 — backend integration
- Mount the webhook gateway in the existing API Worker or a dedicated Worker with a private service binding.
- Add persistent repositories and authenticated Admin endpoints.
- Add Queues and a dead-letter queue for inbound/outbound work.
- Add provider delivery adapters with explicit messaging-window enforcement.
- Configure secrets only after the Meta app and business assets are ready.

### Phase 3 — unified inbox and visual builder
- Add a compact Admin inbox with channel/status filters, conversation history and manual takeover.
- Build a visual node editor over versioned `graph_json` definitions.
- Initial nodes: trigger, condition, keyword/intent, catalog lookup, business setting, send reply, wait, human approval, handoff, close.
- Validate graph connectivity, reachable end nodes, cycles, node configuration and maximum execution depth before activation.

### Phase 4 — controlled activation
- Run in shadow mode with no customer sends.
- Compare proposed decisions with human responses.
- Enable automatic replies for greeting, catalog price and stock only after rule and catalog validation.
- Expand to other intents after evidence review.

## Safety and release constraints

- No real messages are sent by the Phase 1 foundation.
- No production deployment or database migration is performed by this change.
- No customer, order, payment, price or inventory data is modified.
- The engine is isolated under `src/automation`; it does not modify JB Expert QA, JB Malware Engine, Security Guard or any other motor.
- The current active PR remains #464. All changes are appended to its existing head branch; no parallel PR is opened.
