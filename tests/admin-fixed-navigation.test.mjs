import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/admin/index.html", import.meta.url), "utf8");
const styles = [
  await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8"),
  await readFile(new URL("../public/assets/admin-mobile-pwa-navigation.css", import.meta.url), "utf8"),
  await readFile(new URL("../public/assets/maison-jb-admin-compact.css", import.meta.url), "utf8"),
  await readFile(new URL("../public/assets/admin-jb-collections-parity.css", import.meta.url), "utf8"),
].join("\n");
const navigation = await readFile(new URL("../public/assets/admin-navigation.js", import.meta.url), "utf8");
const routes = ["home", "catalog", "organization", "promotions", "purchases", "inventory", "sales", "orders", "logistics", "customers", "credits", "finance", "reports", "settings", "security", "creative"];

test("Fixed Admin navigation exposes sixteen logical routes grouped in compact sections", () => {
  const navStart = html.indexOf('<nav id="admin-nav" class="admin-nav"');
  const navEnd = html.indexOf("</nav>", navStart);
  assert.ok(navStart >= 0 && navEnd > navStart);
  const navMarkup = html.slice(navStart, navEnd);
  for (const route of routes) {
    assert.match(navMarkup, new RegExp(`data-admin-nav="${route}"`), "route " + route);
    assert.match(navMarkup, new RegExp(`id="admin-nav-${route === "finance" ? "expenses" : route}"`), "control id for " + route);
  }
  for (const panel of ["home","sales","orders","catalog","organization","promotions","credits","expenses","pdf","settings","creative"]) {
    assert.match(html, new RegExp(`data-admin-panel="${panel}"`), "physical panel " + panel);
  }
  assert.match(navMarkup, /aria-label="Secciones de administración"/);
  assert.match(navMarkup, /aria-label="Operación diaria"/);
  assert.match(navMarkup, /aria-label="Control y administración"/);
  assert.match(navMarkup, /aria-current="page"/);
  assert.equal((navMarkup.match(/data-admin-nav="/g) || []).length, 16);
  assert.match(navMarkup, /data-admin-nav-logout/u);
  assert.equal((navMarkup.match(/<button/g) || []).length, 17);
});

test("Mobile navigation is an accessible left drawer instead of a compressed bottom row", () => {
  assert.match(html, /id="admin-menu-toggle"[^>]*aria-expanded="false"[^>]*aria-controls="admin-nav"/u);
  assert.match(html, /id="admin-nav-backdrop"/u);
  assert.match(html, /<nav id="admin-nav" class="admin-nav"/u);
  assert.match(styles, /Admin mobile off-canvas navigation/u);
  assert.match(styles, /\.admin-body\.admin-nav-open \.admin-nav/u);
  assert.match(styles, /width:min\(304px,calc\(100vw - 30px\)\)/u);
});

test("Mobile drawer is fixed, safe-area aware and dims the page without reserving bottom-bar space", () => {
  assert.match(styles, /Admin mobile off-canvas navigation/u);
  assert.match(styles, /inset-block-start:calc\(10px \+ env\(safe-area-inset-top,0px\)\)/u);
  assert.match(styles, /inset-block-end:calc\(10px \+ env\(safe-area-inset-bottom,0px\)\)/u);
  assert.match(styles, /env\(safe-area-inset-left,0px\)/u);
  assert.match(styles, /\.admin-nav-backdrop\s*\{[\s\S]*?position:fixed/u);
  assert.match(styles, /#admin-nav-backdrop:not\(\[hidden\]\)[\s\S]*?background:rgba\(12,8,10,\.82\)!important/u);
  assert.match(styles, /#admin-nav-backdrop:not\(\[hidden\]\)[\s\S]*?backdrop-filter:blur\(3px\)/u);
  assert.match(styles, /\.admin-body\.admin-nav-open \.admin-nav/u);
  assert.match(styles, /transform:translateX\(calc\(-100% - 24px\)\)/u);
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

test("Drawer state supports Escape, focus return and inert closed navigation", () => {
  assert.match(navigation, /const setDrawerState = \(requestedOpen/u);
  assert.match(navigation, /navigation\.inert = mobile && !open/u);
  assert.match(navigation, /navigation\.setAttribute\("aria-hidden"/u);
  assert.match(navigation, /event\.key === "Escape"/u);
  assert.match(navigation, /closeDrawer\(\{ returnFocus: true \}\)/u);
  assert.match(navigation, /mobileDrawer\.addEventListener\("change"/u);
});

test("One logical route activation emits exactly one route-change event", () => {
  const start = navigation.indexOf("const activateRoute = (key, {");
  const end = navigation.indexOf("const activateSurface =", start);
  assert.ok(start >= 0 && end > start);
  const activateRoute = navigation.slice(start, end);
  assert.equal((activateRoute.match(/new CustomEvent\("jb:admin-route-change"/g) || []).length, 1);
  assert.match(activateRoute, /catalogView: route\.catalogView \|\| null/u);
});

test("Navigation activation updates active state and hides every inactive panel", () => {
  assert.match(navigation, /const activateRoute = \(key, \{/u);
  assert.match(navigation, /const ADMIN_ROUTES = Object\.freeze/u);
  assert.match(navigation, /const LEGACY_ADMIN_ROUTES = Object\.freeze/u);
  assert.match(navigation, /expenses: "finance"/u);
  assert.match(navigation, /pdf: "catalog"/u);
  assert.match(navigation, /panel\.hidden = panel !== activePanel/);
  assert.match(navigation, /setAttribute\("aria-current", "page"\)/);
  assert.match(navigation, /dashboard\.dataset\.activeRoute = key/);
  assert.match(navigation, /dashboard\.dataset\.activeModule = owner/);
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
  assert.match(navigation, /const resolveHash = hash =>/u);
  assert.match(navigation, /LEGACY_ADMIN_ROUTES\[key\]/u);
  assert.match(navigation, /window\.history\.pushState\(currentState, "", url\)/u);
  assert.match(navigation, /window\.addEventListener\("popstate", syncFromLocation\)/u);
  assert.match(navigation, /window\.addEventListener\("hashchange", syncFromLocation\)/u);
  assert.match(navigation, /dashboard\.dispatchEvent\(new CustomEvent\("jb:admin-module-change"/u);
});


test("The later desktop navigation stylesheet preserves the sidebar viewport clamp", () => {
  const desktopRules = [...styles.matchAll(/@media\(min-width:901px\)\s*\{[\s\S]*?\.admin-body \.admin-nav\s*\{([^}]*)\}/gu)]
    .map(match => match[1]);
  assert.ok(desktopRules.length >= 2, "both desktop navigation stylesheet layers must be covered");
  for (const rule of desktopRules) {
    assert.match(rule, /max-height:calc\(100dvh - 320px\)/u);
    assert.match(rule, /overflow-y:auto/u);
    assert.match(rule, /overflow-x:hidden/u);
  }
  assert.match(html, /admin-mobile-pwa-navigation\.css\?v=20261224-desktop-sidebar-viewport-v2/u);
});

test("Desktop navigation stays sticky, is viewport-bounded and scrolls long menus internally", () => {
  assert.match(styles, /@media\(min-width:901px\)[\s\S]*?\.admin-body \.admin-nav\s*\{[\s\S]*?position:sticky[\s\S]*?align-self:start[\s\S]*?height:max-content[\s\S]*?max-height:calc\(100dvh - 320px\)/u);
  const desktopRules = styles.slice(styles.lastIndexOf("/* Block 5 — keep the desktop sidebar inside the viewport"));
  const desktopNavRule = desktopRules.match(/\.admin-body \.admin-nav\s*\{([^}]*)\}/u)?.[1] ?? "";
  assert.ok(desktopNavRule, "Desktop sticky navigation rule must remain present");
  assert.match(desktopNavRule, /overflow-y:auto/u);
  assert.match(desktopNavRule, /overflow-x:hidden/u);
  assert.match(desktopNavRule, /overscroll-behavior:contain/u);
  assert.doesNotMatch(desktopNavRule, /overflow:\s*visible/u);
});
