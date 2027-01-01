import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const audit = await readFile(new URL("../scripts/audit-admin-fixed-navigation.mjs", import.meta.url), "utf8");
const styles = [
  await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8"),
  await readFile(new URL("../public/assets/admin-mobile-pwa-navigation.css", import.meta.url), "utf8"),
].join("\n");

test("Fixed navigation browser audit retains the complete responsive matrix", () => {
  for (const viewport of [
    '{name:"small-mobile",width:320,height:640}',
    '{name:"compact-mobile",width:360,height:800}',
    '{name:"mobile",width:390,height:844}',
    '{name:"tablet",width:768,height:1024}',
    '{name:"tablet-wide",width:900,height:800}',
    '{name:"mobile-landscape",width:640,height:360}',
    '{name:"desktop",width:1365,height:900}'
  ]) {
    assert.ok(audit.includes(viewport), `Missing viewport coverage: ${viewport}`);
  }
  assert.ok(audit.includes('const themes=["light","dark"]'));
  assert.ok(audit.includes('{key:"home",panel:"home",owner:"home"}'));
  for (const route of ["home","catalog","purchases","inventory","sales","orders","logistics","customers","credits","finance","reports","settings","security"]) {
    assert.ok(audit.includes('key:"' + route + '"'), "Missing logical route in responsive audit: " + route);
  }
  assert.ok(audit.includes('dataset.activeRoute===key'));
});

test("Fixed navigation browser audit protects accessibility and interaction checks", () => {
  for (const assertion of [
    'state.ariaCurrent,"page"',
    'state.buttonWidth>=44',
    'state.buttonHeight>=44',
    'await openMobileNavigation()',
    'getComputedStyle(navigation).visibility==="visible"',
    'state.navTop>=-1&&state.navBottom<=state.viewportHeight+1',
    'await closeMobileNavigation()',
    'body.style.position!=="fixed"',
    'requestAnimationFrame(()=>requestAnimationFrame(resolve))',
    'document.scrollingElement',
    'scrollHeight:scroller?.scrollHeight||0',
    'window.scrollY',
    'keyboardButton.press("Enter")',
    '[data-open-sale-form]',
    'result.runtimeErrors.length,0',
    'page.goBack()',
    'page.goForward()',
    'Logical route URLs synchronize with browser back and forward',
    'Math.abs(after.y-stickyTop)<=2'
  ]) {
    assert.ok(audit.includes(assertion), `Missing browser audit assertion: ${assertion}`);
  }
});


test("Thirteen-route navigation preserves a vertically scrollable drawer and 44px touch targets", () => {
  const navigationBlock = styles.slice(styles.lastIndexOf("/* MAISON JB — 13-module navigation"));
  assert.match(navigationBlock, /overflow-y:auto!important/u);
  assert.match(navigationBlock, /overscroll-behavior:contain/u);
  assert.match(navigationBlock, /min-height:44px!important/u);
  assert.match(navigationBlock, /\.admin-nav-group\s*\{/u);
  assert.match(navigationBlock, /max-height:none!important/u);
});
