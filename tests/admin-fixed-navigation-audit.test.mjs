import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const audit = await readFile(new URL("../scripts/audit-admin-fixed-navigation.mjs", import.meta.url), "utf8");
const styles = await readFile(new URL("../public/assets/admin-mobile-pwa.css", import.meta.url), "utf8");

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
  assert.ok(audit.includes('const modules=["home","sales","orders","catalog","expenses","credits","pdf","settings"]'));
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
    'window.scrollY',
    'keyboardButton.press("Enter")',
    '[data-open-sale-form]',
    'result.runtimeErrors.length,0',
    'page.goBack()',
    'page.goForward()',
    'Module routes synchronize with browser back and forward',
    'Math.abs(after.y-stickyTop)<=2'
  ]) {
    assert.ok(audit.includes(assertion), `Missing browser audit assertion: ${assertion}`);
  }
});


test("Eight-module navigation preserves 44px touch targets on narrow viewports", () => {
  assert.ok(styles.includes("overflow-x:auto;"), "Narrow navigation must allow horizontal touch scrolling");
  assert.ok(styles.includes("overscroll-behavior-x:contain;"), "Horizontal navigation must contain scroll chaining");
  assert.ok(styles.includes("flex:1 0 44px;"), "Navigation buttons must not shrink below 44px");
  assert.ok(styles.includes("scroll-snap-type:x proximity;"), "Navigation items must provide a gentle snap target");
});
