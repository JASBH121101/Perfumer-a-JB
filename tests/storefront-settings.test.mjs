import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_STOREFRONT_SETTINGS,
  normalizeStorefrontSettings,
  resolvePublicStorefrontSettings,
} from "../src/domain/storefront-settings.mjs";

test("storefront defaults to the ordinary JB catalogue with no active campaign", () => {
  assert.deepEqual(normalizeStorefrontSettings(), { ...DEFAULT_STOREFRONT_SETTINGS });
  assert.deepEqual(resolvePublicStorefrontSettings({}, new Date("2026-11-20T12:00:00.000Z")), {
    template: "classic",
    campaign: { id: "none", name: "", active: false },
  });
});

test("only supported public templates and seasonal campaigns are accepted", () => {
  assert.equal(normalizeStorefrontSettings({ template: "luxury" }).template, "luxury");
  assert.equal(normalizeStorefrontSettings({ campaignId: "christmas" }).campaignId, "christmas");
  assert.throws(() => normalizeStorefrontSettings({ template: "unknown" }), /plantilla/u);
  assert.throws(() => normalizeStorefrontSettings({ campaignId: "unknown" }), /campaña/u);
});

test("custom campaigns require a bounded non-empty name", () => {
  assert.throws(() => normalizeStorefrontSettings({ campaignId: "custom" }), /nombre/u);
  assert.equal(normalizeStorefrontSettings({
    campaignId: "custom", customCampaignName: "Aniversario JB",
  }).customCampaignName, "Aniversario JB");
  assert.throws(() => normalizeStorefrontSettings({
    campaignId: "custom", customCampaignName: "x".repeat(61),
  }), /60 caracteres/u);
});

test("campaign schedule validates timestamps and requires end after start", () => {
  assert.throws(() => normalizeStorefrontSettings({ startsAt: "not-a-date" }), /fecha/u);
  assert.throws(() => normalizeStorefrontSettings({
    campaignId: "christmas",
    startsAt: "2026-12-25T10:00:00.000Z",
    endsAt: "2026-12-24T10:00:00.000Z",
  }), /posterior/u);
});

test("campaigns activate at the start instant and revert at the end instant", () => {
  const settings = {
    template: "editorial",
    campaignId: "christmas",
    campaignEnabled: true,
    startsAt: "2026-12-01T00:00:00.000Z",
    endsAt: "2026-12-26T00:00:00.000Z",
  };
  const before = resolvePublicStorefrontSettings(settings, new Date("2026-11-30T23:59:59.999Z"));
  const active = resolvePublicStorefrontSettings(settings, new Date("2026-12-01T00:00:00.000Z"));
  const after = resolvePublicStorefrontSettings(settings, new Date("2026-12-26T00:00:00.000Z"));
  assert.equal(before.campaign.active, false);
  assert.equal(before.campaign.id, "none");
  assert.equal(active.campaign.active, true);
  assert.equal(active.campaign.name, "Navidad");
  assert.equal(active.template, "editorial");
  assert.equal(after.campaign.active, false);
});

test("disabled campaigns never affect the public catalogue", () => {
  const result = resolvePublicStorefrontSettings({
    campaignId: "halloween",
    campaignEnabled: false,
  }, new Date("2026-10-31T18:00:00.000Z"));
  assert.deepEqual(result.campaign, { id: "none", name: "", active: false });
});

test("custom campaign names are returned as plain data for safe text rendering", () => {
  const result = resolvePublicStorefrontSettings({
    campaignId: "custom",
    customCampaignName: "<script>alert(1)</script>",
    campaignEnabled: true,
  }, new Date("2026-11-20T12:00:00.000Z"));
  assert.equal(result.campaign.name, "<script>alert(1)</script>");
});
