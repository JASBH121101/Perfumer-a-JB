import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  findPossibleProductDuplicates,
  normalizeDuplicateText
} from "../public/assets/admin-product-duplicate-advisor.mjs";

const html = readFileSync(new URL("../public/admin/index.html", import.meta.url), "utf8");
const admin = readFileSync(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../public/assets/admin-product-duplicate-advisor.css", import.meta.url), "utf8");
const serviceWorker = readFileSync(new URL("../public/admin/sw.js", import.meta.url), "utf8");

test("duplicate advisor normalizes accents, punctuation and case", () => {
  assert.equal(normalizeDuplicateText("Árabe — Asad Bourbon!"), "arabe asad bourbon");
});

test("duplicate advisor ranks perfume candidates using name, brand and fragrance attributes", () => {
  const products = [
    {
      id: "same",
      categoryId: "perfumes",
      name: "Asad Bourbon",
      attributes: {
        brand: "Lattafa",
        inspiredBy: "Asad Bourbon",
        inspiredBrand: "Lattafa",
        concentration: "EDP",
        volumeMl: "100",
        olfactoryFamily: "Amaderada"
      }
    },
    {
      id: "different-category",
      categoryId: "body-mist",
      name: "Asad Bourbon",
      attributes: { brand: "Lattafa", concentration: "EDP", volumeMl: "100" }
    },
    {
      id: "unrelated",
      categoryId: "perfumes",
      name: "Libre Intense",
      attributes: { brand: "Yves Saint Laurent", concentration: "EDP", volumeMl: "90" }
    }
  ];

  const matches = findPossibleProductDuplicates({
    products,
    draft: {
      name: "Asad Bourbon",
      categoryId: "perfumes",
      attributes: {
        brand: "Lattafa",
        inspiredBy: "Asad Bourbon",
        inspiredBrand: "Lattafa",
        concentration: "EDP",
        volumeMl: "100",
        olfactoryFamily: "Amaderada"
      }
    }
  });

  assert.equal(matches.length, 1);
  assert.equal(matches[0].product.id, "same");
  assert.ok(matches[0].score >= 0.9);
  assert.ok(matches[0].reasons.includes("Misma marca comercial"));
  assert.ok(matches[0].reasons.includes("100 ml"));
});

test("duplicate advisor excludes the product being edited and requires a matching product template", () => {
  const products = [{
    id: "editing",
    categoryId: "perfumes",
    name: "Sauvage",
    attributes: { brand: "Dior" }
  }];

  assert.deepEqual(findPossibleProductDuplicates({
    products,
    editingId: "editing",
    draft: { name: "Sauvage", categoryId: "perfumes", attributes: { brand: "Dior" } }
  }), []);

  assert.deepEqual(findPossibleProductDuplicates({
    products,
    draft: { name: "Sauvage", categoryId: "body-mist", attributes: { brand: "Dior" } }
  }), []);
});

test("duplicate advisor does not compare different product types inside one catalog category", () => {
  const products = [{
    id: "mist",
    categoryId: "perfumes",
    productType: "body-mist",
    name: "Asad Bourbon",
    attributes: { brand: "Lattafa", concentration: "EDP", volumeMl: "100" }
  }];
  const matches = findPossibleProductDuplicates({
    products,
    draft: {
      name: "Asad Bourbon",
      categoryId: "perfumes",
      productType: "perfume",
      attributes: { brand: "Lattafa", concentration: "EDP", volumeMl: "100" }
    }
  });
  assert.deepEqual(matches, []);
});

test("Admin exposes fragrance-family filtering and a non-blocking duplicate review panel", () => {
  assert.match(html, /id="product-olfactory-family-filter"/u);
  assert.match(html, /id="product-duplicate-panel"/u);
  assert.match(html, /data-duplicate-results/u);
  assert.match(admin, /initializeAdminProductDuplicateAdvisor/u);
  assert.match(admin, /inspiredBy/u);
  assert.match(admin, /baseNotes/u);
  assert.match(admin, /olfactoryFamily/u);
  assert.match(css, /@media\(max-width:560px\)/u);
  assert.match(serviceWorker, /admin-product-duplicate-advisor\.mjs/u);
  assert.match(serviceWorker, /admin-product-duplicate-advisor\.css/u);
  assert.match(serviceWorker, /perfumeria-jb-admin-shell-v120/u);
});
