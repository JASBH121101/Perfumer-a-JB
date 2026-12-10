import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const html = read("../public/index.html");
const css = read("../public/assets/styles.css");
const adminHtml = read("../public/admin/index.html");

test("MAISON JB desktop hero spans one grid column and centers the complete master logo", () => {
  const rule = css.match(/\.hero\.hero-image\.hero-brand\{([^}]*)\}/u)?.[1] ?? "";
  assert.match(rule, /grid-template-columns\s*:\s*minmax\(0,\s*1fr\)/u);
  assert.match(rule, /place-items\s*:\s*center/u);
  assert.match(rule, /height\s*:\s*clamp\(360px,\s*42vw,\s*620px\)/u);
  assert.match(rule, /aspect-ratio\s*:\s*auto/u);
  assert.match(html, /<section class="hero hero-image hero-brand"/u);
  assert.match(html, /<img class="hero-image-art"[^>]+width="4572"[^>]+height="3308"/u);
});

test("MAISON JB master logo keeps contain sizing on desktop and mobile", () => {
  const rule = css.match(/\.hero\.hero-image\.hero-brand \.hero-image-art\{([^}]*)\}/u)?.[1] ?? "";
  assert.match(rule, /object-fit\s*:\s*contain/u);
  assert.match(rule, /max-width\s*:\s*820px/u);
  assert.match(rule, /max-height\s*:\s*100%/u);
  assert.match(css, /@media\(max-width:650px\)\{\.hero\.hero-image\.hero-brand\{[^}]*grid-template-columns:none/u);
});


test("public catalogue and Admin invalidate the shared stylesheet cache after the hero repair", () => {
  const expected = "styles.css?v=20261210-maison-jb-cache-fix-v3";
  assert.ok(html.includes(expected), "Public catalogue must request the refreshed stylesheet URL");
  assert.ok(adminHtml.includes(expected), "Admin must request the refreshed shared stylesheet URL");
});

test("MAISON JB desktop hero is capped in height and logo width", () => {
  const heroRule = css.match(/\.hero\.hero-image\.hero-brand\{([^}]*)\}/u)?.[1] ?? "";
  const imageRule = css.match(/\.hero\.hero-image\.hero-brand \.hero-image-art\{([^}]*)\}/u)?.[1] ?? "";
  assert.match(heroRule, /height\s*:\s*clamp\(360px,\s*42vw,\s*620px\)/u);
  assert.match(imageRule, /width\s*:\s*min\(100%,\s*820px\)/u);
});
