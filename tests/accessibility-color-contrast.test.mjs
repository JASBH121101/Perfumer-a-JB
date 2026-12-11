import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const css = await readFile(new URL("../public/assets/styles.css", import.meta.url), "utf8");
const darkLuxuryCss = await readFile(new URL("../public/assets/maison-jb-dark-luxury.css", import.meta.url), "utf8");

function variable(name) {
  const match = css.match(new RegExp("--" + name + ":(#[0-9a-fA-F]{6})"));
  assert.ok(match, "Missing CSS color variable --" + name);
  return match[1];
}

function luminance(hex) {
  const channels = hex.slice(1).match(/.{2}/gu).map(value => parseInt(value, 16) / 255);
  const linear = channels.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(first, second) {
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test("advisor metadata text meets WCAG AA contrast for normal text", () => {
  const rule = css.match(/\.advisor-product-meta\{([^}]*)\}/u)?.[1] ?? "";
  assert.match(rule, /color:var\(--gold-contrast\)/u);
  const foreground = variable("gold-contrast");
  assert.ok(contrastRatio(foreground, variable("paper")) >= 4.5);
  assert.ok(contrastRatio(foreground, variable("white")) >= 4.5);
});

test("visible focus indicators use a color with at least 3:1 contrast on light surfaces", () => {
  assert.match(css, /\.advisor-fab:focus-visible\{outline:3px solid var\(--gold-contrast\)/u);
  assert.doesNotMatch(css, /#a98758|\.advisor-fab:focus-visible\{[^}]*#d7b97c/u);
  const focusColor = variable("gold-contrast");
  assert.ok(contrastRatio(focusColor, variable("paper")) >= 3);
  assert.ok(contrastRatio(focusColor, variable("white")) >= 3);
});


test("Storefront filter boundaries and the floating advisor keep visible contrast", () => {
  const finalBlock = css.slice(css.lastIndexOf("/* Block 5 — final certification remediations"));
  assert.ok(finalBlock.length > 0, "final audit remediations are present");
  assert.match(finalBlock, /\.filter-select-wrap select\s*\{[^}]*border-color:\s*var\(--gold-contrast\)/u);
  assert.match(finalBlock, /body\[data-storefront-template="luxury"\] \.filter-select-wrap select\s*\{[^}]*border-color:#e4c98e/u);
  assert.match(finalBlock, /\.advisor-fab\s*\{[^}]*border-color:#e4c98e/u);
  assert.ok(contrastRatio("#e4c98e", "#211c18") >= 3, "gold boundary remains visible against dark product surfaces");
});

test("Public product labels and links meet the 12px minimum, including mobile descriptions", () => {
  const finalBlock = css.slice(css.lastIndexOf("/* Block 5 — final certification remediations"));
  assert.match(finalBlock, /\.product-visual span\s*\{[^}]*font-size:12px/u);
  assert.match(finalBlock, /\.text-link\s*\{[^}]*font-size:12px/u);
  assert.match(finalBlock, /\.product-info p\s*\{[^}]*font-size:12px/u);
});


test("Final advisor boundary adapts to light and dark storefront surfaces", () => {
  const followupBlock = css.slice(css.lastIndexOf("/* Block 5 QA follow-up"));
  assert.match(followupBlock, /\.advisor-fab\s*\{[^}]*border-color:var\(--gold-contrast\)/u);
  assert.match(followupBlock, /body\[data-storefront-template="luxury"\] \.advisor-fab\s*\{[^}]*border-color:#e4c98e/u);
  assert.ok(contrastRatio("#76552f", "#f6f2ec") >= 3);
  assert.ok(contrastRatio("#e4c98e", "#12100e") >= 3);
});


test("Dark Luxury foregrounds maintain WCAG AA contrast on approved dark surfaces", () => {
  assert.ok(contrastRatio("#D4AF37", "#30242A") >= 4.5);
  assert.ok(contrastRatio("#F3EEE9", "#5A0D1C") >= 4.5);
  assert.ok(contrastRatio("#BDB2B7", "#1E1E1E") >= 4.5);
  assert.ok(darkLuxuryCss.includes("--paper:#111114;"));
  assert.ok(darkLuxuryCss.includes("--white:#1E1E1E;"));
  assert.ok(darkLuxuryCss.includes("--gold:#D4AF37;"));
});
