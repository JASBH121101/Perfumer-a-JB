import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  formatOlfactoryNotes,
  parseOlfactoryNotes,
  serializeOlfactoryNotes,
} from "../public/assets/olfactory-notes.js";

test("parses one note per line and preserves the entered order", () => {
  assert.deepEqual(
    parseOlfactoryNotes("Jazmín\nLimón\nCedro"),
    ["Jazmín", "Limón", "Cedro"],
  );
});

test("accepts CRLF, legacy comma lists, semicolons and pasted bullets", () => {
  assert.deepEqual(
    parseOlfactoryNotes("• Bergamota\r\n- Limón; Mandarina, Jazmín"),
    ["Bergamota", "Limón", "Mandarina", "Jazmín"],
  );
});

test("removes blank entries and duplicates without alphabetizing", () => {
  assert.deepEqual(
    parseOlfactoryNotes("Vainilla\nÁmbar\nvainilla\n\nSándalo"),
    ["Vainilla", "Ámbar", "Sándalo"],
  );
});

test("formats notes with middle dots for public presentation", () => {
  assert.equal(
    formatOlfactoryNotes("Bergamota\nLimón\nMandarina"),
    "Bergamota · Limón · Mandarina",
  );
});

test("serializes normalized notes as newline-separated entries", () => {
  assert.equal(
    serializeOlfactoryNotes("Bergamota, Limón\nMandarina; Jazmín"),
    "Bergamota\nLimón\nMandarina\nJazmín",
  );
});

test("returns an empty list for absent notes", () => {
  assert.deepEqual(parseOlfactoryNotes(null), []);
  assert.equal(formatOlfactoryNotes(" \n ; "), "");
  assert.equal(serializeOlfactoryNotes(undefined), "");
});


test("admin, product detail and PDF use the same olfactory note helper", async () => {
  const [admin, detail, pdf] = await Promise.all([
    readFile(new URL("../public/assets/admin-v2.js", import.meta.url), "utf8"),
    readFile(new URL("../public/assets/product-detail-page.mjs", import.meta.url), "utf8"),
    readFile(new URL("../public/assets/catalog-pdf.js", import.meta.url), "utf8"),
  ]);
  assert.match(admin, /serializeOlfactoryNotes/u);
  assert.match(detail, /formatOlfactoryNotes/u);
  assert.match(pdf, /formatOlfactoryNotes/u);
  assert.match(detail, /legacyNotes/u);
  assert.match(pdf, /attributes\\.olfactoryNotes/u);
});
