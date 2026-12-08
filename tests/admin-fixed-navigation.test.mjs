import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const styles = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");
const navigation = await readFile(new URL("../public/assets/admin-navigation.js", import.meta.url), "utf8");
const modules = ["home", "catalog", "sales", "orders", "expenses", "credits", "pdf", "settings"];

test("Fixed Admin navigation exposes eight real button controls and panel relationships", () => {
  const navStart = html.indexOf('<nav class="admin-nav"');
  const navEnd = html.indexOf("</nav>", navStart);
  assert.ok(navStart >= 0 && navEnd > navStart);
  const navMarkup = html.slice(navStart, navEnd);
  for (const module of modules) {
    assert.match(navMarkup, new RegExp(`data-admin-nav="${module}"`));
    assert.match(navMarkup, new RegExp(`aria-controls="admin-panel-${module}"`));
    assert.match(navMarkup, new RegExp(`id="admin-nav-${module}"`));
  }
  assert.match(navMarkup, /aria-label="Secciones de administración"/);
  assert.match(navMarkup, /aria-current="page"/);
  assert.equal((navMarkup.match(/<button/g) || []).length, 8);
});

test("Eight-module mobile navigation stays in one eight-column row", () => {
  assert.ok(styles.includes("grid-template-columns:repeat(8,minmax(0,1fr))"));
  assert.ok(styles.includes("grid-template-columns:repeat(4,minmax(0,1fr))"));
  assert.ok(styles.includes("--admin-nav-content-height:124px"));
  assert.equal(styles.includes(".admin-body .admin-nav{grid-template-columns:repeat(6"), false);
});

test("Mobile navigation is fixed, safe-area aware and reserves content space", () => {
  assert.match(styles, /@media\(max-width:900px\)[\s\S]*?\.admin-body \.admin-nav\s*\{[\s\S]*?position:fixed/);
  assert.match(styles, /inset-block-end:\s*0/);
  assert.match(styles, /env\(safe-area-inset-bottom,0px\)/);
  assert.match(styles, /env\(safe-area-inset-left,0px\)/);
  assert.match(styles, /env\(safe-area-inset-right,0px\)/);
  assert.match(styles, /--admin-nav-content-height:\s*68px/);
  assert.match(styles, /padding-bottom:calc\(var\(--admin-nav-content-height\)[\s\S]*?safe-area-inset-bottom/);
});

test("Navigation controls meet touch target and keyboard focus requirements", () => {
  assert.match(styles, /\.admin-body \.admin-nav button\s*\{[\s\S]*?min-height:44px/);
  assert.match(styles, /\.admin-body \.admin-nav button\s*\{[\s\S]*?touch-action:manipulation/);
  assert.match(styles, /\.admin-body \.admin-nav button:focus-visible\s*\{[\s\S]*?outline:3px solid var\(--gold-contrast\)/);
  assert.match(styles, /\.admin-body \.admin-nav button\[aria-current="page"\]\s*\{[\s\S]*?background:var\(--gold-contrast\)/);
});

test("Short landscape mobile layout keeps navigation compact and touchable", () => {
  assert.match(styles, /@media\(max-width:900px\) and \(max-height:450px\)/);
  assert.match(styles, /--admin-nav-content-height:\s*58px/);
  assert.match(styles, /flex-direction:row/);
  assert.match(styles, /min-height:48px/);
});

test("Navigation activation updates active state and hides every inactive panel", () => {
  assert.match(navigation, /const activate = \(key, \{ scrollToTop = true, updateLocation = false, replaceLocation = false \} = \{\}\)/);
  assert.match(navigation, /panel\.hidden = panel !== activePanel/);
  assert.match(navigation, /setAttribute\("aria-current", "page"\)/);
  assert.match(navigation, /dashboard\.dataset\.activeModule = key/);
  assert.match(navigation, /navigation\.dataset\.activeModule = key/);
  assert.match(navigation, /window\.scrollTo\(\{ top: 0, behavior: "instant" \}\)/);
});

test("Quick actions still open the corresponding module and sale entry", () => {
  assert.match(html, /data-admin-nav="catalog"/);
  assert.match(html, /data-admin-nav="sales" data-open-sale-form/);
  assert.match(navigation, /hasAttribute\("data-open-sale-form"\)/);
  assert.match(navigation, /formDetails\.open = true/);
});


test("Module URLs support browser back and forward without dropping the active panel", () => {
  assert.match(navigation, /const moduleFromLocation = \(\) =>/u);
  assert.match(navigation, /window\.history\.pushState\(currentState, "", url\)/u);
  assert.match(navigation, /window\.addEventListener\("popstate", syncFromLocation\)/u);
  assert.match(navigation, /window\.addEventListener\("hashchange", syncFromLocation\)/u);
  assert.match(navigation, /dashboard\.dispatchEvent\(new CustomEvent\("jb:admin-module-change"/u);
});


test("Desktop navigation stays sticky without stretching to the full module row", () => {
  assert.match(styles, /@media\(min-width:901px\)[\s\S]*?\.admin-body \.admin-nav\s*\{[\s\S]*?position:sticky[\s\S]*?align-self:start[\s\S]*?height:max-content[\s\S]*?max-height:calc\(100dvh - 32px\)/u);
  const desktopRules = styles.slice(styles.lastIndexOf("/* Block 5 — explicitly constrain desktop sticky navigation"));
  const desktopNavRule = desktopRules.match(/\.admin-body \.admin-nav\s*\{([^}]*)\}/u)?.[1] ?? "";
  assert.ok(desktopNavRule, "Desktop sticky navigation rule must remain present");
  assert.match(desktopNavRule, /overflow:visible/u);
  assert.doesNotMatch(desktopNavRule, /overflow-y:auto|overflow:auto/u);
});
