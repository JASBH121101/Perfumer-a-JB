import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  getStorefrontCampaignOptions,
  resolveStorefrontCampaignDesign,
} from "../public/assets/storefront-campaigns.js";

const expectedCampaigns = [
  "none", "valentines", "mothers-day", "fathers-day", "agostinas",
  "independence", "halloween", "black-november", "christmas", "custom",
];

test("web campaign registry preserves every existing seasonal campaign", () => {
  assert.deepEqual(getStorefrontCampaignOptions().map(item => item.id), expectedCampaigns);
});

test("seasonal campaigns expose web presentation fields independently from document export", () => {
  for (const { id } of getStorefrontCampaignOptions()) {
    const design = resolveStorefrontCampaignDesign({ campaignId: id });
    assert.equal(design.campaignId, id);
    assert.ok(design.campaignTheme.accent);
    assert.ok(design.campaignTheme.deep);
    assert.ok(design.campaignTheme.paper);
    assert.ok(design.campaignTheme.ink);
    if (id !== "none") {
      assert.ok(design.campaignKicker);
      assert.ok(design.campaignSubtitle);
      assert.ok(design.campaignBadge);
      assert.notEqual(design.campaignMotif, "none");
    }
  }
});

test("custom campaign title is bounded and storefront uses the web-only resolver", () => {
  const design = resolveStorefrontCampaignDesign({
    campaignId: "custom",
    customCampaignName: "  MAISON JB · Edición especial  ",
  });
  assert.equal(design.campaignName, "MAISON JB · Edición especial");
  assert.equal(resolveStorefrontCampaignDesign({
    campaignId: "custom",
    customCampaignName: "x".repeat(100),
  }).campaignName.length, 60);
  const store = readFileSync(new URL("../public/assets/store.js", import.meta.url), "utf8");
  assert.match(store, /resolveStorefrontCampaignDesign/u);
  assert.doesNotMatch(store, /resolvePdfDesign|campaign-templates\.js/u);
});
