import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const styles = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const responsiveAudit = await readFile(new URL("../scripts/audit-admin-responsive-modules.mjs", import.meta.url), "utf8");
const compactStyles = await readFile(new URL("../public/assets/admin-mobile-ux-category-hierarchy.css", import.meta.url), "utf8");

test("Block 1 compacts Admin cards and dashboard rhythm at mobile and tablet widths", () => {
  const block = styles.slice(styles.lastIndexOf("/* Block 1 — compact Admin ergonomics"));
  assert.ok(block.length > 0, "Block 1 compact ergonomics rules exist");
  assert.match(block, /@media \(min-width:651px\) and \(max-width:900px\)/u);
  assert.match(block, /@media \(max-width:650px\)/u);
  assert.match(block, /\.admin-body \.admin-module\s*\{[\s\S]*?display:grid;[\s\S]*?gap:10px/u);
  assert.match(block, /\.admin-body \.admin-module \.card-heading\s*\{[\s\S]*?margin-bottom:8px/u);
  assert.match(block, /\.admin-body \.stat-card\s*\{[\s\S]*?padding:9px 8px/u);
  assert.match(block, /\.admin-body \.stat-card strong\s*\{[\s\S]*?font-size:22px/u);
  assert.match(block, /\.admin-body \.stat-card span\s*\{[\s\S]*?font-size:12px/u);
});

test("Block 1 keeps touch targets and all five Admin modules intact", () => {
  assert.match(styles, /\.admin-body \.form-grid input:not\(\[type=checkbox\]\):not\(\[type=radio\]\)[\s\S]*?min-height:\s*44px/u);
  assert.match(styles, /\.admin-body \.admin-nav button\s*\{[\s\S]*?min-height:\s*54px/u);
  for (const section of ["home", "catalog", "sales", "pdf", "settings"]) {
    assert.match(html, new RegExp('data-admin-panel="' + section + '"', "u"));
  }
  assert.match(html, /admin-mobile-pwa\.css\?v=/u);
});

test("Responsive typography audit distinguishes route headings from compact card headings", () => {
  assert.ok(responsiveAudit.includes("const primaryHeadingSizes=visibleHeadings"));
  assert.ok(responsiveAudit.includes("size>=18&&size<=23"));
  assert.ok(responsiveAudit.includes("const cardHeadingSizes=visibleHeadings"));
  assert.ok(responsiveAudit.includes('node=>!node.closest(".card-heading,.admin-locations-module .admin-settings-heading")'));
  assert.ok(responsiveAudit.includes('node=>node.closest(".card-heading,.admin-locations-module .admin-settings-heading")'));
  assert.ok(responsiveAudit.includes("size>=15&&size<=22"));
  assert.ok(compactStyles.includes("font-size:clamp(15px,1.2vw,18px);"));
});

test("Block 1 responsive certification includes narrow 320px phones", () => {
  assert.match(responsiveAudit, /name:"narrow-mobile",width:320,height:740/u);
  assert.match(responsiveAudit, /name:"compact-mobile",width:360,height:800/u);
  assert.match(responsiveAudit, /name:"mobile",width:390,height:844/u);
});
