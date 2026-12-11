import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, accountUi, accountCss, modalUi, modalCss] = await Promise.all([
  readFile(new URL("../public/index.html", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/customer-account-ui.mjs", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/customer-account.css", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/storefront-modal-scroll-lock.mjs", import.meta.url), "utf8"),
  readFile(new URL("../public/assets/storefront-modal-scroll-lock.css", import.meta.url), "utf8"),
]);

test("customer login remembers only the username and never persists a password", () => {
  assert.match(accountUi, /name="rememberUsername" type="checkbox"/u);
  assert.match(accountUi, /jb-customer-remembered-username-v1/u);
  assert.match(accountUi, /localStorage\.setItem\(REMEMBERED_USERNAME_KEY, rememberedUsername\)/u);
  assert.doesNotMatch(accountUi, /localStorage\.setItem\([^\n]*password/u);
  assert.match(accountUi, /autocomplete="username"/u);
});

test("customer login and registration expose accessible password visibility controls", () => {
  for (const id of ["customer-login-password", "customer-register-password"]) {
    assert.match(accountUi, new RegExp("id=\"" + id + "\""));
    assert.match(accountUi, new RegExp("data-password-visibility=\"" + id + "\""));
    assert.match(accountUi, new RegExp("aria-controls=\"" + id + "\""));
  }
  assert.match(accountUi, /input\.type = reveal \? "text" : "password"/u);
  assert.match(accountUi, /toggle\.setAttribute\("aria-pressed", String\(reveal\)\)/u);
});

test("all public storefront data-entry dialogs are present and use the responsive viewport", () => {
  assert.match(html, /interactive-widget=resizes-content/u);
  assert.match(accountUi, /dialog\.id = "customer-account-dialog"/u);
  assert.match(accountUi, /data-account-address-form/u);
  assert.match(accountUi, /dataset\.customerReviewForm = "true"/u);
  assert.match(html, /id="order-customer-form"/u);
  assert.match(html, /id="advisor-form"/u);
});

test("open storefront dialogs track the visual viewport and reveal focused controls", () => {
  assert.match(modalUi, /windowRef\?\.visualViewport/u);
  assert.match(modalUi, /viewport\?\.addEventListener\?\.\("resize"/u);
  assert.match(modalUi, /viewport\?\.addEventListener\?\.\("scroll"/u);
  assert.match(modalUi, /dialog\.addEventListener\?\.\("focusin"/u);
  assert.match(modalUi, /target\.scrollIntoView\(\{ block: "nearest"/u);
  assert.match(modalUi, /record\.cleanupKeyboard\?\.\(\)/u);
});

test("account, checkout and advisor dialogs shrink to the visible viewport on mobile", () => {
  assert.match(modalCss, /--storefront-visual-height/u);
  assert.match(modalCss, /--storefront-visual-top/u);
  assert.match(modalCss, /\.customer-account-shell\{[^}]*max-height:calc\(var\(--storefront-visual-height/u);
  assert.match(accountCss, /\.customer-account-field\{[^}]*display:grid/u);
  assert.match(accountCss, /\.customer-password-field\{[^}]*display:flex/u);
  assert.match(accountCss, /\.customer-account-remember\{[^}]*display:flex/u);
  assert.match(accountCss, /scroll-margin-block:18px/u);
});
