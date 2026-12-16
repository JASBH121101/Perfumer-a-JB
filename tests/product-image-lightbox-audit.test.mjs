import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const audit = readFileSync(new URL("../scripts/audit-product-image-lightbox.mjs", import.meta.url), "utf8");

test("product image viewer browser audit exercises double tap, pinch, pan and wheel zoom", () => {
  assert.match(audit, /Double tap on the product image zooms in to 2\.5×/u);
  assert.match(audit, /A second double tap while zoomed restores the image to 1×/u);
  assert.match(audit, /Two-pointer pinch gesture increases the image zoom/u);
  assert.match(audit, /Dragging while zoomed pans the image without changing zoom level/u);
  assert.match(audit, /Mouse wheel zoom increases the image scale on desktop/u);
  assert.match(audit, /image\.setPointerCapture = \(\) => \{\}/u);
});

test("product image viewer browser audit is restricted to an isolated local preview with synthetic catalog data", () => {
  assert.match(audit, /restricted to the isolated localhost preview/u);
  assert.match(audit, /GET-only synthetic catalog fixture/u);
  assert.match(audit, /read_only_lightbox_audit/u);
  assert.match(audit, /apiMutations\.length === 0/u);
  assert.match(audit, /externalRequests\.length === 0/u);
  assert.match(audit, /httpErrors\.length === 0/u);
  assert.match(audit, /failedRequests\.length === 0/u);
  assert.match(audit, /assets\/qa-modal-photo\.svg/u);
});

test("viewer close certification waits for the temporary history marker, prior scroll policy and exact scroll to restore", () => {
  assert.match(audit, /history\.state \|\| \{\}, "jbImageViewer"/u);
  assert.match(audit, /history\.scrollRestoration === restoration/u);
  assert.match(audit, /Math\.abs\(window\.scrollY - expectedY\) < 8/u);
  assert.match(audit, /document\.activeElement === button/u);
  assert.match(audit, /imageSourceCleared/u);
});

test("product image viewer audit covers Escape, close button, Android Back and Forward marker cleanup", () => {
  assert.match(audit, /page\.keyboard\.press\("Escape"\)/u);
  assert.match(audit, /product-image-lightbox__close/u);
  assert.match(audit, /history\.back\(\)/u);
  assert.match(audit, /history\.forward\(\)/u);
  assert.match(audit, /Browser Forward does not reopen a viewer/u);
});
