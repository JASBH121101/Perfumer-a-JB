const SCENE_TONES = Object.freeze({
  citrico: "#9E9B4E",
  dulce: "#B97848",
  amaderado: "#9C6A47",
  aromatico: "#507456",
  fresco: "#3D9183",
  acuatico: "#3B83A8",
  especiado: "#B45B36",
  floral: "#A35F88",
  frutal: "#AE4E61",
  avainillado: "#B3945C",
  ambarado: "#B9773D",
  atalcado: "#81739A",
  cuero: "#954B3E",
  almizclado: "#8A8C9C",
});

const $ = (root, selector) => root?.querySelector(selector) ?? null;
const text = value => String(value ?? "").replace(/\s+/gu, " ").trim();

function list(value, limit = 3) {
  const source = Array.isArray(value) ? value : [value];
  const values = source.flatMap(item => String(item ?? "").split(/[,;|\n]+/u))
    .map(text).filter(Boolean);
  return [...new Map(values.map(value => [value.normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLocaleLowerCase("es"), value])).values()].slice(0, limit);
}

function productImage(product, getImageUrl) {
  const images = Array.isArray(product?.images) ? product.images : [];
  for (const image of images) {
    const url = getImageUrl?.(image);
    if (url) return url;
  }
  return "";
}

function productNotes(attributes) {
  return [
    ...list(attributes?.topNotes, 2),
    ...list(attributes?.heartNotes ?? attributes?.middleNotes, 2),
    ...list(attributes?.baseNotes, 2),
  ].slice(0, 5);
}

function productDescription(product) {
  const attributes = product?.attributes ?? {};
  const description = text(product?.description || attributes.shortDescription || attributes.description);
  if (description) return description;
  const notes = productNotes(attributes);
  if (notes.length) return "Una composición de " + notes.join(", ") + ".";
  const profiles = list(attributes.aromaticProfiles, 3);
  if (profiles.length) return "Una fragancia de carácter " + profiles.join(", ").toLocaleLowerCase("es") + ".";
  return "Descubrí su carácter y perfil olfativo en los detalles de esta fragancia.";
}

function makeElement(tag, className, value = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value) element.textContent = value;
  return element;
}

function makeButton(label, className, action) {
  const button = makeElement("button", className, label);
  button.type = "button";
  if (action) button.addEventListener("click", action);
  return button;
}

export function renderMaisonImmersiveHero(products, {
  getImageUrl,
  formatPrice = () => "",
  onSelect = () => {},
} = {}) {
  const hero = document.querySelector("#inicio");
  const staticContent = $(hero, "[data-hero-static]");
  const carousel = $(hero, "[data-hero-carousel]");
  if (!hero || !staticContent || !carousel) return false;

  const items = (Array.isArray(products) ? products : [])
    .filter(product => product && text(product.slug) && text(product.name))
    .map(product => ({ product, imageUrl: productImage(product, getImageUrl) }))
    .filter(entry => entry.imageUrl)
    .slice(0, 8);

  if (items.length < 2) {
    carousel.hidden = true;
    carousel.replaceChildren();
    staticContent.hidden = false;
    delete hero.dataset.heroMode;
    return false;
  }

  carousel.replaceChildren();
  staticContent.hidden = true;
  carousel.hidden = false;
  hero.dataset.heroMode = "carousel";
  carousel.setAttribute("role", "region");
  carousel.setAttribute("aria-roledescription", "carrusel");
  carousel.setAttribute("aria-label", "Explorador inmersivo de fragancias MAISON JB");
  carousel.tabIndex = 0;

  const slidesHost = makeElement("div", "maison-immersive-slides");
  const selector = makeElement("nav", "maison-immersive-selector");
  selector.setAttribute("aria-label", "Elegí una fragancia");
  const selectorLabel = makeElement("p", "maison-immersive-selector__label", "TOCÁ UNA FRAGANCIA O DESLIZÁ PARA EXPLORAR");
  const selectorItems = makeElement("div", "maison-immersive-selector__items");
  selector.append(selectorLabel, selectorItems);

  const controls = makeElement("div", "maison-immersive-controls");
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "Controles del explorador de fragancias");
  const previous = makeButton("‹", "maison-immersive-arrow", () => activate(activeIndex - 1));
  previous.setAttribute("aria-label", "Fragancia anterior");
  const dots = makeElement("div", "maison-immersive-dots");
  dots.setAttribute("role", "group");
  dots.setAttribute("aria-label", "Seleccionar fragancia");
  const counter = makeElement("span", "maison-immersive-counter", "01 / " + String(items.length).padStart(2, "0"));
  const next = makeButton("›", "maison-immersive-arrow", () => activate(activeIndex + 1));
  next.setAttribute("aria-label", "Siguiente fragancia");
  controls.append(previous, dots, counter, next);

  let activeIndex = 0;
  let pointerStart = null;
  const slides = [];
  const selectorButtons = [];
  const dotButtons = [];

  items.forEach(({ product, imageUrl }, index) => {
    const attributes = product.attributes && typeof product.attributes === "object" ? product.attributes : {};
    const scene = text(attributes.primaryAromaticScene || attributes.aromaticScene || attributes.visualScene).toLocaleLowerCase("es");
    const tone = SCENE_TONES[scene] || "#8D5264";
    const slide = makeElement("article", "maison-hero-slide");
    slide.hidden = index !== 0;
    slide.inert = index !== 0;
    slide.setAttribute("aria-hidden", index === 0 ? "false" : "true");
    slide.setAttribute("role", "group");
    slide.dataset.productSlug = text(product.slug);
    slide.style.setProperty("--maison-fragrance-tone", tone);

    const copy = makeElement("div", "maison-hero-slide__copy");
    const eyebrow = makeElement("p", "maison-hero-slide__eyebrow",
      "MAISON JB  ·  FRAGANCIA " + String(index + 1).padStart(2, "0") + " / " + String(items.length).padStart(2, "0"));
    const title = makeElement("h2", "maison-hero-slide__title", text(product.name));
    const brandName = text(attributes.brand);
    const brand = makeElement("p", "maison-hero-slide__brand", brandName && brandName.toLocaleLowerCase("es") !== text(product.name).toLocaleLowerCase("es") ? brandName : "COLECCIÓN MAISON JB");
    const description = makeElement("p", "maison-hero-slide__description", productDescription(product));
    const profiles = makeElement("div", "maison-hero-slide__profiles");
    const profileValues = list(attributes.aromaticProfiles ?? attributes.olfactoryFamily, 3);
    for (const profile of profileValues) profiles.append(makeElement("span", "maison-hero-slide__profile", profile));
    const notes = productNotes(attributes);
    const notesLine = makeElement("p", "maison-hero-slide__notes", notes.join("  ·  "));
    notesLine.hidden = notes.length === 0;
    const priceValue = text(formatPrice(product));
    const price = makeElement("p", "maison-hero-slide__price", priceValue && priceValue !== "Consultar precio" ? priceValue : "Precio bajo consulta");
    const cta = makeButton("VER FRAGANCIA", "maison-hero-slide__cta", () => onSelect(text(product.slug)));
    cta.setAttribute("aria-label", "Ver detalles de " + text(product.name));
    const secondary = makeElement("a", "maison-hero-slide__catalog-link", "EXPLORAR CATÁLOGO");
    secondary.href = "#catalogo";
    copy.append(eyebrow, title, brand, description);
    if (profileValues.length) copy.append(profiles);
    if (notes.length) copy.append(notesLine);
    copy.append(price, cta, secondary);

    const media = makeElement("div", "maison-hero-slide__media");
    const glow = makeElement("span", "maison-hero-slide__glow");
    glow.setAttribute("aria-hidden", "true");
    const image = makeElement("img", "maison-hero-slide__image");
    image.src = imageUrl;
    image.alt = text(product.name);
    image.loading = index === 0 ? "eager" : "lazy";
    image.decoding = "async";
    image.draggable = false;
    const signature = makeElement("span", "maison-hero-slide__signature", "MAISON JB");
    media.append(glow, image, signature);
    slide.append(copy, media);
    slidesHost.append(slide);
    slides.push(slide);

    const selectorButton = makeButton(text(product.name), "maison-immersive-selector__item", () => activate(index));
    selectorButton.setAttribute("aria-pressed", index === 0 ? "true" : "false");
    selectorButton.setAttribute("aria-label", "Mostrar " + text(product.name));
    selectorItems.append(selectorButton);
    selectorButtons.push(selectorButton);

    const dot = makeButton("", "maison-immersive-dot", () => activate(index));
    dot.setAttribute("aria-label", "Mostrar fragancia " + String(index + 1) + ": " + text(product.name));
    dot.setAttribute("aria-current", index === 0 ? "true" : "false");
    dots.append(dot);
    dotButtons.push(dot);
  });

  function activate(nextIndex, animate = true) {
    if (!slides.length) return;
    const normalized = (nextIndex + slides.length) % slides.length;
    if (normalized === activeIndex) return;
    const nextSlide = slides[normalized];
    const currentSlide = slides[activeIndex];
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
    const shouldAnimate = animate && !reducedMotion;
    slides.forEach((slide, index) => {
      const inactive = index !== normalized;
      slide.hidden = inactive;
      slide.inert = inactive;
      slide.setAttribute("aria-hidden", inactive ? "true" : "false");
      slide.classList.toggle("is-active", !inactive);
      slide.classList.remove("is-entering");
    });
    if (shouldAnimate) {
      nextSlide.classList.add("is-entering");
      window.requestAnimationFrame(() => nextSlide.classList.remove("is-entering"));
    }
    activeIndex = normalized;
    selectorButtons.forEach((button, index) => {
      button.setAttribute("aria-pressed", index === activeIndex ? "true" : "false");
      button.classList.toggle("is-active", index === activeIndex);
    });
    dotButtons.forEach((button, index) => button.setAttribute("aria-current", index === activeIndex ? "true" : "false"));
    counter.textContent = String(activeIndex + 1).padStart(2, "0") + " / " + String(items.length).padStart(2, "0");
    previous.disabled = false;
    next.disabled = false;
    carousel.dataset.activeProduct = text(items[activeIndex].product.slug);
    carousel.style.setProperty("--maison-fragrance-tone", slides[activeIndex].style.getPropertyValue("--maison-fragrance-tone"));
    currentSlide?.setAttribute("data-last-active", "true");
  }

  previous.addEventListener("click", () => activate(activeIndex - 1));
  next.addEventListener("click", () => activate(activeIndex + 1));
  selectorButtons[0]?.classList.add("is-active");
  carousel.style.setProperty("--maison-fragrance-tone", slides[0].style.getPropertyValue("--maison-fragrance-tone"));
  carousel.dataset.activeProduct = text(items[0].product.slug);

  carousel.addEventListener("keydown", event => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      activate(activeIndex + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      activate(activeIndex - 1);
    }
  });
  carousel.addEventListener("pointerdown", event => {
    if (event.target instanceof Element && event.target.closest("button, a")) return;
    if (event.isPrimary === false || (event.pointerType === "mouse" && event.button !== 0)) return;
    pointerStart = { x: event.clientX, y: event.clientY };
  });
  carousel.addEventListener("pointerup", event => {
    if (!pointerStart) return;
    const deltaX = event.clientX - pointerStart.x;
    const deltaY = event.clientY - pointerStart.y;
    pointerStart = null;
    if (Math.abs(deltaX) < 48 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return;
    activate(activeIndex + (deltaX < 0 ? 1 : -1));
  });
  carousel.addEventListener("pointercancel", () => { pointerStart = null; });

  carousel.append(slidesHost, selector, controls);
  const existingTitle = staticContent.querySelector(".hero-image-art");
  if (existingTitle) existingTitle.alt = "MAISON JB — " + text(items[0].product.name);
  return true;
}

export function renderImmersiveProductNavigation(target, products, activeSlug, onSelect = () => {}) {
  if (!target) return false;
  target.querySelector(":scope > .storefront-fragrance-nav")?.remove();
  const items = (Array.isArray(products) ? products : [])
    .filter(product => product && text(product.slug) && text(product.name))
    .slice(0, 16);
  if (items.length < 2) return false;

  const nav = makeElement("nav", "storefront-fragrance-nav");
  nav.setAttribute("aria-label", "Cambiar a otra fragancia");
  const header = makeElement("div", "storefront-fragrance-nav__heading");
  header.append(
    makeElement("p", "storefront-fragrance-nav__eyebrow", "MAISON JB · EXPLORADOR"),
    makeElement("span", "storefront-fragrance-nav__hint", "Elegí otra fragancia sin volver al catálogo"),
  );
  const listHost = makeElement("div", "storefront-fragrance-nav__items");
  for (const [index, product] of items.entries()) {
    const slug = text(product.slug);
    const active = slug === text(activeSlug);
    const button = makeButton(text(product.name), "storefront-fragrance-nav__item" + (active ? " is-active" : ""), () => {
      if (!active) onSelect(slug);
    });
    button.setAttribute("aria-current", active ? "true" : "false");
    button.setAttribute("aria-label", (active ? "Fragancia actual: " : "Ver fragancia: ") + text(product.name));
    button.append(makeElement("small", "", String(index + 1).padStart(2, "0")));
    listHost.append(button);
  }
  nav.append(header, listHost);
  target.prepend(nav);
  return true;
}
