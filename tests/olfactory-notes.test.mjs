import test from "node:test";
import assert from "node:assert/strict";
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
