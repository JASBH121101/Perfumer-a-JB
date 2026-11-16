const optionalText = (value, field) => {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string" || !value.trim()) throw new TypeError(field + " must be a non-empty string");
  return value.trim();
};
export function normalizeCatalogIdentity(input) {
  const brand = optionalText(input.brand, "brand");
  const model = optionalText(input.model, "model");
  const market = optionalText(input.market ?? input.region, "market");
  const condition = optionalText(input.condition, "condition");
  const aliases = input.aliases ?? [];
  if (!Array.isArray(aliases) || aliases.length > 24 ||
      aliases.some(item => typeof item !== "string" || !item.trim())) {
    throw new TypeError("aliases must be an array of at most 24 non-empty strings");
  }
  return {
    ...(brand ? { brand } : {}),
    ...(model ? { model } : {}),
    ...(aliases.length ? { aliases: Object.freeze([...new Set(aliases.map(item => item.trim()))]) } : {}),
    ...(market ? { market } : {}),
    ...(condition ? { condition } : {}),
  };
}
