const f = (key, sourceKey, es, en, type, extra = {}) => ({
  key, sourceKey, label: { es, en }, type, required: false, showPublic: true,
  searchable: false, width: type === "textarea" ? "full" : "half", ...extra,
});

const template = {
  id: "nexora-perfumery",
  version: 12,
  categories: [
    {
      id: "perfumes", name: { es: "Perfumes", en: "Perfumes" },
      productTypes: ["perfume", "traditional_attar", "concentrated_perfume_oil", "attar_labelled_perfume_oil", "attar_oil", "travel_spray", "manufacturer_sample"],
      groups: [{
        id: "fragrance-profile", name: { es: "Clasificación y fragancia", en: "Classification & fragrance" },
        fields: [
          f("classification", "perfume_type", "Tipo de producto", "Product classification", "select", { options: ["Original", "Inspiración", "Genérico"] }),
          f("commercialFamily", "commercial_family", "Familia comercial", "Commercial family", "select", { options: ["Árabe", "Diseñador", "Nicho"], searchable: true }),
          f("brand", "brand", "Marca comercial", "Brand", "text", { searchable: true }),
          f("inspiredBy", "inspired_by", "Perfume de referencia", "Reference fragrance", "text", { searchable: true, requiredWhen: { field: "classification", value: "Inspiración" } }),
          f("inspiredBrand", "inspired_brand", "Marca original", "Original brand", "text", { searchable: true, requiredWhen: { field: "classification", value: "Inspiración" } }),
          f("concentration", "concentration", "Concentración", "Concentration", "select", { options: ["Parfum", "Extrait", "EDP", "EDT", "EDC", "Eau Fraîche", "Aceite perfumado"], searchable: true }),
          f("volumeMl", "content", "Contenido", "Volume", "number", { unitDimension: "volume", unitCode: "ml", minimum: 0, exclusiveMinimum: true }),
          f("audience", "audience", "Público objetivo", "Audience", "select", { options: ["Mujer", "Hombre", "Unisex"], searchable: true }),
          f("aromaticProfiles", "aromatic_profiles", "Perfil aromático", "Aromatic profile", "multiselect", { options: ["Cítrico", "Dulce", "Amaderado", "Aromático", "Fresco", "Acuático", "Especiado", "Floral", "Frutal", "Avainillado", "Ambarado", "Atalcado", "Cuero", "Almizclado"], minSelections: 2, maxSelections: 4, searchable: true, width: "full" }),
          f("olfactoryFamily", "olfactory_family", "Familia olfativa específica", "Specific fragrance family", "text", { searchable: true }),
          f("topNotes", "top_notes", "Notas de salida", "Top notes", "textarea", { searchable: true }),
          f("heartNotes", "heart_notes", "Notas de corazón", "Heart notes", "textarea", { searchable: true }),
          f("baseNotes", "base_notes", "Notas de fondo", "Base notes", "textarea", { searchable: true }),
          f("characterTraits", "character_traits", "Carácter del aroma", "Scent character", "text", { searchable: true }),
          f("intensityLevel", "intensity_level", "Intensidad", "Intensity", "select", { options: ["Suave", "Moderada", "Intensa", "Muy intensa"] }),
          f("projectionLevel", "projection_level", "Proyección", "Projection", "select", { options: ["Cercana", "Moderada", "Alta", "Muy alta"] }),
          f("sillageLevel", "sillage_level", "Estela", "Sillage", "select", { options: ["Baja", "Moderada", "Alta", "Muy alta"] }),
          f("timesOfDay", "times_of_day", "Ocasión / momento", "Occasion / time of day", "multiselect", { options: ["Diario", "Oficina / Trabajo", "Salida nocturna", "Fiesta / Eventos", "Cita romántica", "Formal / Ocasión especial", "Casual / Fin de semana", "Gimnasio / Actividad deportiva"], maxSelections: 8, searchable: true, width: "full" }),
          f("longevity", "longevity", "Duración estimada", "Estimated longevity", "select", { options: ["4–6 horas", "6–8 horas", "8–10 horas", "10+ horas", "Por confirmar"], searchable: true }),
          f("climateTags", "climate_tags", "Clima recomendado", "Recommended climate", "text"),
          f("olfactoryNotes", "olfactory_notes", "Notas olfativas antiguas", "Legacy fragrance notes", "textarea", { showPublic: false }),
        ],
      }],
    },
    {
      id: "body-mist", name: { es: "Body mist", en: "Body mist" },
      productTypes: ["body_mist", "body_spray"],
      groups: [{
        id: "body-mist-details", name: { es: "Detalles del body mist", en: "Body mist details" },
        fields: [
          f("brand", "body_mist_brand", "Marca comercial", "Brand", "text", { searchable: true }),
          f("aroma", "body_mist_aroma", "Aroma", "Scent", "text", { searchable: true }),
          f("volumeMl", "body_mist_content", "Contenido", "Volume", "number", { unitDimension: "volume", unitCode: "ml", minimum: 0, exclusiveMinimum: true }),
          f("audience", "body_mist_audience", "Público objetivo", "Audience", "select", { options: ["Mujer", "Hombre", "Unisex"] }),
          f("olfactoryFamily", "body_mist_family", "Familia olfativa", "Fragrance family", "select", { options: ["Floral", "Frutal", "Cítrica", "Dulce", "Fresca", "Amaderada", "Otra"] }),
          f("characterTraits", "body_mist_character_traits", "Carácter del aroma", "Scent character", "text", { searchable: true }),
          f("intensityLevel", "body_mist_intensity_level", "Intensidad", "Intensity", "select", { options: ["Suave", "Moderada", "Intensa", "Muy intensa"] }),
          f("projectionLevel", "body_mist_projection_level", "Proyección", "Projection", "select", { options: ["Cercana", "Moderada", "Alta", "Muy alta"] }),
          f("sillageLevel", "body_mist_sillage_level", "Estela", "Sillage", "select", { options: ["Baja", "Moderada", "Alta", "Muy alta"] }),
          f("timesOfDay", "body_mist_times_of_day", "Ocasión / momento", "Occasion / time of day", "multiselect", { options: ["Diario", "Oficina / Trabajo", "Salida nocturna", "Fiesta / Eventos", "Cita romántica", "Formal / Ocasión especial", "Casual / Fin de semana", "Gimnasio / Actividad deportiva"], maxSelections: 8, searchable: true, width: "full" }),
          f("climateTags", "body_mist_climate_tags", "Clima recomendado", "Recommended climate", "text"),
        ],
      }],
    },
    {
      id: "sets", name: { es: "Sets", en: "Sets" }, productTypes: ["perfume_set"],
      groups: [{
        id: "set-contents", name: { es: "Contenido del set", en: "Set contents" },
        fields: [
          f("brand", "set_brand", "Marca comercial", "Brand", "text", { searchable: true }),
          f("contents", "set_contents", "Productos incluidos", "Included products", "textarea"),
          f("pieceCount", "set_items_count", "Cantidad de piezas", "Number of pieces", "number", { unitDimension: "count", unitCode: "piezas", minimum: 1 }),
          f("audience", "set_audience", "Público objetivo", "Audience", "select", { options: ["Mujer", "Hombre", "Unisex"] }),
        ],
      }],
    },
    {
      id: "decants", name: { es: "Decants", en: "Decants" }, productTypes: ["decant"],
      groups: [{
        id: "decant-source", name: { es: "Perfume de origen y presentación", en: "Source fragrance & presentation" },
        fields: [
          f("parentFragranceId", "parent_fragrance_id", "Perfume de origen", "Source fragrance", "text", { required: true }),
          f("volumeMl", "content", "Contenido del decant", "Decant volume", "number", { unitDimension: "volume", unitCode: "ml", required: true, minimum: 0, exclusiveMinimum: true }),
        ],
      }],
    },
  ],
};

export function getNexoraPerfumeryTemplate(locale = "es") {
  const lang = locale === "en" ? "en" : "es";
  return {
    id: template.id,
    version: template.version,
    categories: template.categories.map(category => ({
      id: category.id,
      name: category.name[lang],
      productTypes: [...category.productTypes],
      groups: category.groups.map(group => ({
        id: group.id,
        name: group.name[lang],
        fields: group.fields.map(definition => ({
          ...definition,
          label: definition.label[lang],
          options: definition.options ? [...definition.options] : undefined,
        })),
      })),
    })),
  };
}

export function getNexoraPerfumerySourceDefinition() {
  return {
    sourceRepository: "JASBH121101/JB-Expert-QA",
    sourceBranch: "NEXORA-Core",
    sourceCommit: "d5f4cf9f66255fd268c84478552d22655fc64ebd",
    importedNexoraSnapshotCommit: "c83f4297f12fc3f804d396b3d3e4203cc8d4e7ae",
    templateVersion: template.version,
  };
}
