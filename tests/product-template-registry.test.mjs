import test from "node:test";
import assert from "node:assert/strict";
import {
  createProductTemplateRegistry,
  GENERAL_PRODUCT_TEMPLATE_DEFINITION,
  normalizeProductTemplateDefinition,
  projectProductTemplateAttributes,
  validateProductTemplateAttributes,
} from "../src/domain/product-template-registry.mjs";

const clothingTemplate = {
  id: "clothing",
  name: "Ropa",
  version: 2,
  productTypes: ["clothing"],
  groups: [{
    id: "apparel",
    name: "Prenda",
    fields: [
      { key: "brand", label: "Marca", type: "text", searchable: true },
      { key: "size", label: "Talla", type: "select", options: ["S", "M", "L"], required: true },
      { key: "color", label: "Color", type: "text" },
      { key: "internalSupplierCode", label: "Código interno", type: "text", showPublic: false },
    ],
  }],
};

test("normalizes extensible product templates and keeps stable product type IDs", () => {
  const normalized = normalizeProductTemplateDefinition(clothingTemplate);
  assert.equal(normalized.id, "clothing");
  assert.equal(normalized.version, 2);
  assert.deepEqual(normalized.productTypes, ["clothing"]);
  assert.equal(normalized.groups[0].fields.find(field => field.key === "size").required, true);
});

test("registry rejects duplicate template IDs and returns defensive copies", () => {
  assert.throws(() => createProductTemplateRegistry([clothingTemplate, clothingTemplate]), /Duplicate product template/u);
  const registry = createProductTemplateRegistry([clothingTemplate]);
  const first = registry.get("clothing");
  first.groups[0].fields[0].label = "Changed";
  assert.equal(registry.get("clothing").groups[0].fields[0].label, "Marca");
  assert.equal(registry.has("clothing"), true);
});

test("validates field types, required options, ranges and conditional fields", () => {
  const template = {
    id: "conditioned",
    name: "Condicional",
    productTypes: ["physical_product"],
    groups: [{
      id: "details",
      name: "Detalles",
      fields: [
        { key: "kind", label: "Tipo", type: "select", options: ["Other", "Pack"] },
        { key: "packCount", label: "Unidades", type: "number", minimum: 1, requiredWhen: { field: "kind", value: "Pack" } },
      ],
    }],
  };
  assert.deepEqual(validateProductTemplateAttributes({ kind: "Other" }, template), { kind: "Other" });
  assert.throws(() => validateProductTemplateAttributes({ kind: "Pack" }, template), /packCount is required/u);
  assert.throws(() => validateProductTemplateAttributes({ kind: "Pack", packCount: 0 }, template), /below its allowed minimum/u);
  assert.throws(() => validateProductTemplateAttributes({ kind: "Nope" }, template), /not an allowed option/u);
  assert.throws(() => validateProductTemplateAttributes({ kind: "Other", unknown: "x" }, template), /Unknown product template field/u);
});


test("multiselect fields enforce unique options and configured selection limits", () => {
  const template = {
    id: "aromatic-products",
    name: "Perfumes",
    productTypes: ["perfume"],
    groups: [{
      id: "aromatic-profile",
      name: "Perfil aromático",
      fields: [{
        key: "aromaticProfiles",
        label: "Perfil aromático",
        type: "multiselect",
        options: ["Cítrico", "Dulce", "Amaderado", "Aromático"],
        minSelections: 2,
        maxSelections: 3,
      }],
    }],
  };
  assert.deepEqual(
    validateProductTemplateAttributes({ aromaticProfiles: ["Cítrico", "Amaderado"] }, template),
    { aromaticProfiles: ["Cítrico", "Amaderado"] },
  );
  assert.deepEqual(validateProductTemplateAttributes({ aromaticProfiles: [] }, template), { aromaticProfiles: [] });
  assert.throws(
    () => validateProductTemplateAttributes({ aromaticProfiles: ["Cítrico"] }, template),
    /at least 2 selections/u,
  );
  assert.throws(
    () => validateProductTemplateAttributes({ aromaticProfiles: ["Cítrico", "Dulce", "Amaderado", "Aromático"] }, template),
    /at most 3 selections/u,
  );
  assert.throws(
    () => validateProductTemplateAttributes({ aromaticProfiles: ["Cítrico", "Cítrico"] }, template),
    /unique allowed options/u,
  );
  assert.throws(
    () => normalizeProductTemplateDefinition({
      ...template,
      groups: [{ ...template.groups[0], fields: [{ ...template.groups[0].fields[0], minSelections: 4, maxSelections: 2 }] }],
    }),
    /minimum selection count greater than its maximum/u,
  );
});

test("supports explicit extension fields without weakening the template allowlist", () => {
  const result = validateProductTemplateAttributes(
    { size: "M", sizeCode: "M-REG" },
    clothingTemplate,
    { additionalFields: [{ key: "sizeCode", type: "text", options: [] }] },
  );
  assert.deepEqual(result, { size: "M", sizeCode: "M-REG" });
});

test("public projection exposes only fields marked public", () => {
  const result = projectProductTemplateAttributes({
    brand: "JB",
    size: "M",
    internalSupplierCode: "SUP-SECRET",
    unknownPrivate: "x",
  }, clothingTemplate);
  assert.deepEqual(result, { brand: "JB", size: "M" });
});

test("general product template supports common attributes without perfume assumptions", () => {
  const registry = createProductTemplateRegistry([GENERAL_PRODUCT_TEMPLATE_DEFINITION]);
  const template = registry.get("general-products");
  const result = validateProductTemplateAttributes({
    brand: "JB",
    model: "Classic",
    size: "M",
    color: "Negro",
    warrantyMonths: 6,
  }, template);
  assert.equal(result.brand, "JB");
  assert.equal(result.size, "M");
  assert.ok(template.productTypes.includes("clothing"));
  assert.ok(template.productTypes.includes("cosmetic"));
  assert.throws(() => validateProductTemplateAttributes({ weight: 0 }, template), /below its allowed minimum/u);
});


test("strict date values and extension field IDs are validated", () => {
  const datedTemplate = {
    id: "dated-products",
    name: "Productos con fecha",
    productTypes: ["physical_product"],
    groups: [{ id: "dates", name: "Fechas", fields: [
      { key: "expiryDate", label: "Vencimiento", type: "date", required: true },
    ] }],
  };
  assert.throws(
    () => validateProductTemplateAttributes({ expiryDate: "2026-02-30" }, datedTemplate),
    /valid ISO date/u,
  );
  assert.throws(
    () => validateProductTemplateAttributes(
      { duplicateKey: "x" },
      clothingTemplate,
      { additionalFields: [{ key: "size", type: "text" }] },
    ),
    /Duplicate template field key/u,
  );
});
