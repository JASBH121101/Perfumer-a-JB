import { extractMetaIncomingMessages } from "./meta-webhooks.mjs";
import { DuplicateAutomationWebhookEventError } from "../platform/postgres-automation-repository.mjs";
import { evaluateAutomation, detectAutomationIntent } from "./rule-engine.mjs";
import { resolveCatalogAvailability } from "../../public/assets/catalog-publication.js";

function toDate(value, fallback) {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value ?? fallback);
  return Number.isFinite(date.getTime()) ? date : new Date(fallback);
}

function formatPublicPrice(price) {
  if (!price || typeof price !== "object") return undefined;
  const amount = Number(price.amount);
  const currency = String(price.currency ?? "").toUpperCase();
  if (!Number.isFinite(amount) || amount < 0 || !/^[A-Z]{3}$/u.test(currency)) return undefined;
  try {
    return new Intl.NumberFormat("es-NI", { style: "currency", currency }).format(amount);
  } catch {
    return amount.toFixed(2) + " " + currency;
  }
}

function publicCatalogForAutomation(products) {
  return (Array.isArray(products) ? products : []).map(product => {
    const attributes = product?.attributes && typeof product.attributes === "object" ? product.attributes : {};
    const availability = resolveCatalogAvailability({
      attributes,
      stockQuantity: product?.stockQuantity,
    });
    const availabilityLabel = availability === "available" ? "Disponible"
      : availability === "on_order" ? "Bajo pedido"
      : availability === "out_of_stock" ? "Agotado" : null;
    const olfactoryProfile = attributes.olfactoryProfile ?? attributes.olfactoryNotes ??
      attributes.olfactoryFamily ?? attributes.olfactory_family ?? product?.description ?? "";
    return {
      id: String(product?.id ?? ""),
      name: String(product?.name ?? ""),
      priceLabel: formatPublicPrice(product?.price),
      availabilityLabel,
      olfactoryProfile: String(olfactoryProfile).trim().slice(0, 600),
    };
  }).filter(product => product.id && product.name);
}

function handoffDecision(intent, reason) {
  return {
    status: "needs_human",
    action: "handoff",
    intent: intent || "unknown",
    handoff: true,
    reason,
    reply: null,
  };
}

/**
 * Persists and evaluates only messages addressed to an active Meta channel.
 * It never calls Meta Graph API and never sends a customer message. Approved
 * replies are persisted to the transactional outbox for a later delivery worker.
 */
export async function processMetaWebhookPayload({
  channel,
  payload,
  payloadSha256,
  repository,
  catalogRepository,
  clock = () => new Date(),
} = {}) {
  if (!repository || !catalogRepository) throw new TypeError("Automation persistence and catalog repositories are required");
  if (!["whatsapp", "messenger"].includes(channel)) throw new TypeError("Unsupported Meta messaging channel");

  const receivedAtDate = toDate(clock(), new Date().toISOString());
  const receivedAt = receivedAtDate.toISOString();
  const incoming = extractMetaIncomingMessages(channel, payload);
  if (!incoming.length) {
    return { accepted: 0, processed: 0, duplicates: 0, ignored: 0, repliesQueued: 0, handoffs: 0 };
  }

  const [rules, rawCatalog, businessInfo] = await Promise.all([
    repository.listActiveRules(channel),
    catalogRepository.listPublicAdvisorProducts(),
    repository.getBusinessInfo(),
  ]);
  const catalog = publicCatalogForAutomation(rawCatalog);
  const stats = { accepted: incoming.length, processed: 0, duplicates: 0, ignored: 0, repliesQueued: 0, handoffs: 0 };

  for (const message of incoming) {
    const providerEventId = String(message.externalMessageId ?? "");
    const externalAccountId = channel === "whatsapp" ? message.phoneNumberId : message.pageId;
    if (!externalAccountId) {
      await repository.recordIgnoredEvent({
        channel, providerEventId, payloadSha256, receivedAt,
      });
      stats.ignored += 1;
      continue;
    }

    const connection = await repository.getActiveChannel(channel, externalAccountId);
    if (!connection) {
      await repository.recordIgnoredEvent({
        channel, providerEventId, payloadSha256, receivedAt,
      });
      stats.ignored += 1;
      continue;
    }

    const record = await repository.beginInboundMessage({
      message,
      payloadSha256,
      connectionId: connection.id,
      receivedAt,
    });
    if (record.duplicate) {
      stats.duplicates += 1;
      continue;
    }

    try {
      const serviceWindowExpiresAt = toDate(record.serviceWindowExpiresAt, receivedAt);
      const windowOpen = receivedAtDate.getTime() < serviceWindowExpiresAt.getTime();
      const hasOnlyAttachmentPlaceholder = /^\[El cliente envió un archivo adjunto\]$/u.test(String(message.text ?? "").trim());
      let decision = hasOnlyAttachmentPlaceholder
        ? handoffDecision(detectAutomationIntent(""), "attachment_requires_human")
        : evaluateAutomation({
            message: message.text,
            channel,
            mode: record.mode,
            paused: false,
            rules,
            catalog,
            businessInfo,
            contact: { name: message.contactName || "" },
          });

      if (!windowOpen) {
        decision = handoffDecision(decision.intent, "messaging_window_closed");
      }

      // A conversation already in manual mode is intentionally silent; it must
      // not generate another alert for every follow-up message from the customer.
      const newHumanHandoff = decision.handoff === true && record.mode !== "manual";
      const result = await repository.finishInboundMessage({
        record,
        decision,
        alert: newHumanHandoff,
        replyAllowed: windowOpen,
        processedAt: receivedAt,
      });
      stats.processed += 1;
      if (result.replyQueued) stats.repliesQueued += 1;
      if (result.alertQueued) stats.handoffs += 1;
    } catch (error) {
      // A concurrent worker may have reclaimed an expired processing lease.
      // The repository's transactional completion guard rolls this batch back
      // if another worker already finalized the provider event.
      if (error instanceof DuplicateAutomationWebhookEventError) {
        stats.duplicates += 1;
        continue;
      }
      try {
        await repository.markWebhookEventFailed(record.webhookEventId);
      } catch {
        // Preserve the original processing failure; Meta can retry the event.
      }
      throw error;
    }
  }

  return stats;
}
