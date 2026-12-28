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

function productImage(product, getImageUrl) {
  const images = Array.isArray(product?.images) ? product.images : [];
  for (const image of images) {
    const url = getImageUrl?.(image);
    if (url) return url;
  }
  return "";
}

function makeElement(tag, className, value = "") {
  const element = document.createElement(tag);
  if (className) {
    /* Explicit class inventory lets the static CSS reachability audit resolve
       each renderer token without guessing about arbitrary runtime class names. */
    switch (className) {
      case "maison-hero-carousel": element.className = "maison-hero-carousel"; break;
      case "maison-hero-slide": element.className = "maison-hero-slide"; break;
      case "maison-hero-slide__copy": element.className = "maison-hero-slide__copy"; break;
      case "maison-hero-slide__cta": element.className = "maison-hero-slide__cta"; break;
      case "maison-hero-slide__eyebrow": element.className = "maison-hero-slide__eyebrow"; break;
      case "maison-hero-slide__backdrop": element.className = "maison-hero-slide__backdrop"; break;
      case "maison-hero-slide__glow": element.className = "maison-hero-slide__glow"; break;
      case "maison-hero-slide__image": element.className = "maison-hero-slide__image"; break;
      case "maison-hero-slide__image-trigger": element.className = "maison-hero-slide__image-trigger"; break;
      case "maison-hero-slide__media": element.className = "maison-hero-slide__media"; break;
      case "maison-hero-slide__olfactory-profile": element.className = "maison-hero-slide__olfactory-profile"; break;
      case "maison-hero-slide__olfactory-profile-label": element.className = "maison-hero-slide__olfactory-profile-label"; break;
      case "maison-hero-slide__olfactory-profile-value": element.className = "maison-hero-slide__olfactory-profile-value"; break;
      case "maison-hero-slide__price": element.className = "maison-hero-slide__price"; break;
      case "maison-hero-slide__signature": element.className = "maison-hero-slide__signature"; break;
      case "maison-hero-slide__title": element.className = "maison-hero-slide__title"; break;
      case "maison-immersive-arrow": element.className = "maison-immersive-arrow"; break;
      case "maison-immersive-controls": element.className = "maison-immersive-controls"; break;
      case "maison-immersive-counter": element.className = "maison-immersive-counter"; break;
      case "maison-immersive-dot": element.className = "maison-immersive-dot"; break;
      case "maison-immersive-dots": element.className = "maison-immersive-dots"; break;
      case "maison-immersive-selector": element.className = "maison-immersive-selector"; break;
      case "maison-immersive-selector__items": element.className = "maison-immersive-selector__items"; break;
      case "maison-immersive-selector__item": element.className = "maison-immersive-selector__item"; break;
      case "maison-immersive-selector__label": element.className = "maison-immersive-selector__label"; break;
      case "maison-immersive-slides": element.className = "maison-immersive-slides"; break;
      case "maison-immersive-toggle": element.className = "maison-immersive-toggle"; break;
      case "storefront-fragrance-nav": element.className = "storefront-fragrance-nav"; break;
      case "storefront-fragrance-nav__eyebrow": element.className = "storefront-fragrance-nav__eyebrow"; break;
      case "storefront-fragrance-nav__heading": element.className = "storefront-fragrance-nav__heading"; break;
      case "storefront-fragrance-nav__hint": element.className = "storefront-fragrance-nav__hint"; break;
      case "storefront-fragrance-nav__items": element.className = "storefront-fragrance-nav__items"; break;
      case "storefront-fragrance-nav__item": element.className = "storefront-fragrance-nav__item"; break;
      default: throw new TypeError("Unsupported MAISON JB element class: " + String(className));
    }
  }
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
  root = null,
  getImageUrl,
  formatPrice = () => "",
  getScene = () => "",
  getAromaticProfiles = () => [],
  onSelect = () => {},
} = {}) {
  const mountRoot = root || document.querySelector("#inicio");
  const isBrandHero = mountRoot?.id === "inicio";
  const staticContent = isBrandHero ? $(mountRoot, "[data-hero-static]") : null;
  let carousel = isBrandHero ? $(mountRoot, "[data-hero-carousel]") : null;
  if (!mountRoot || (isBrandHero && (!staticContent || !carousel))) return false;

  const items = (Array.isArray(products) ? products : [])
    .filter(product => product && text(product.slug) && text(product.name))
    .map(product => ({ product, imageUrl: productImage(product, getImageUrl) }))
    .filter(entry => entry.imageUrl)
    .slice(0, 8);

  if (items.length < 2) {
    if (isBrandHero) {
      carousel.hidden = true;
      carousel.replaceChildren();
      staticContent.hidden = false;
      mountRoot.dataset.heroMode = "static";
    } else {
      mountRoot.replaceChildren();
      mountRoot.hidden = true;
      delete mountRoot.dataset.heroMode;
    }
    return false;
  }

  if (isBrandHero) {
    carousel.replaceChildren();
    staticContent.hidden = true;
    carousel.hidden = false;
    mountRoot.dataset.heroMode = "carousel";
  } else {
    mountRoot.replaceChildren();
    mountRoot.hidden = false;
    mountRoot.dataset.heroMode = "carousel";
    carousel = makeElement("div", "maison-hero-carousel");
    carousel.hidden = false;
    mountRoot.append(carousel);
  }
  carousel.setAttribute("role", "region");
  carousel.setAttribute("aria-roledescription", "carrusel");
  carousel.setAttribute("aria-label", "Carrusel destacado de fragancias MAISON JB");
  carousel.tabIndex = 0;

  const slidesHost = makeElement("div", "maison-immersive-slides");
  const selector = makeElement("nav", "maison-immersive-selector");
  selector.setAttribute("aria-label", "Elegí una fragancia");
  const selectorLabel = makeElement("p", "maison-immersive-selector__label", "ELEGÍ TU FRAGANCIA");
  const selectorItems = makeElement("div", "maison-immersive-selector__items");
  selector.append(selectorLabel, selectorItems);

  const controls = makeElement("div", "maison-immersive-controls");
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "Controles del carrusel destacado de fragancias");
  const previous = makeButton("‹", "maison-immersive-arrow", () => activate(activeIndex - 1));
  previous.setAttribute("aria-label", "Fragancia anterior");
  const dots = makeElement("div", "maison-immersive-dots");
  dots.setAttribute("role", "group");
  dots.setAttribute("aria-label", "Seleccionar fragancia");
  const counter = makeElement("span", "maison-immersive-counter", "01 / " + String(items.length).padStart(2, "0"));
  const next = makeButton("›", "maison-immersive-arrow", () => activate(activeIndex + 1));
  next.setAttribute("aria-label", "Siguiente fragancia");

  let activeIndex = 0;
  let pointerStart = null;
  let suppressImageClickUntil = 0;
  const reducedMotionPreference = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
  let autoplayPaused = reducedMotionPreference;
  const autoplayToggle = makeButton("", "maison-immersive-toggle", () => {
    autoplayPaused = !autoplayPaused;
    syncAutoplayControl();
  });
  const syncAutoplayControl = () => {
    autoplayToggle.textContent = autoplayPaused ? "REPRODUCIR" : "PAUSAR";
    autoplayToggle.setAttribute("aria-label", autoplayPaused ? "Reproducir carrusel" : "Pausar carrusel");
    autoplayToggle.setAttribute("aria-pressed", autoplayPaused ? "true" : "false");
    carousel.dataset.autoplayState = autoplayPaused ? "paused" : "playing";
  };
  syncAutoplayControl();
  controls.append(previous, dots, counter, next, autoplayToggle);

  const slides = [];
  const selectorButtons = [];
  const dotButtons = [];

  items.forEach(({ product, imageUrl }, index) => {
    const attributes = product.attributes && typeof product.attributes === "object" ? product.attributes : {};
    const scene = text(getScene(attributes) || attributes.primaryAromaticScene || attributes.aromaticScene || attributes.visualScene).toLocaleLowerCase("es");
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
      "FRAGANCIA " + String(index + 1).padStart(2, "0") + " / " + String(items.length).padStart(2, "0"));
    const title = makeElement("h2", "maison-hero-slide__title", text(product.name));
    const priceValue = text(formatPrice(product));
    const price = makeElement("p", "maison-hero-slide__price", priceValue && priceValue !== "Consultar precio" ? priceValue : "Precio bajo consulta");
    const aromaticProfileValues = getAromaticProfiles(attributes);
    const aromaticProfiles = Array.isArray(aromaticProfileValues)
      ? aromaticProfileValues.map(text).filter(Boolean).slice(0, 3)
      : [];
    let olfactoryProfile = null;
    if (aromaticProfiles.length) {
      olfactoryProfile = makeElement("p", "maison-hero-slide__olfactory-profile");
      const profileLabel = makeElement("span", "maison-hero-slide__olfactory-profile-label", "PERFIL OLFATIVO");
      const profileValue = makeElement("span", "maison-hero-slide__olfactory-profile-value", " · " + aromaticProfiles.join(" · "));
      olfactoryProfile.append(profileLabel, profileValue);
    }
    const cta = makeButton("VER FRAGANCIA", "maison-hero-slide__cta", () => onSelect(text(product.slug)));
    cta.setAttribute("aria-label", "Ver detalles de " + text(product.name));
    copy.append(eyebrow, title, price);
    if (olfactoryProfile) copy.append(olfactoryProfile);
    copy.append(cta);

    const media = makeElement("div", "maison-hero-slide__media");
    // Reuse the product's own photograph as a soft, edge-to-edge backdrop.
    // The crisp portrait stays separate and fully visible above this layer.
    const backdrop = makeElement("img", "maison-hero-slide__backdrop");
    backdrop.src = imageUrl;
    backdrop.alt = "";
    backdrop.setAttribute("aria-hidden", "true");
    backdrop.loading = index === 0 ? "eager" : "lazy";
    backdrop.decoding = "async";
    backdrop.draggable = false;
    const glow = makeElement("span", "maison-hero-slide__glow");
    glow.setAttribute("aria-hidden", "true");
    const imageTrigger = makeButton("", "maison-hero-slide__image-trigger");
    imageTrigger.setAttribute("data-image-preview", imageUrl);
    imageTrigger.setAttribute("data-image-alt", text(product.name));
    imageTrigger.setAttribute("aria-label", "Ampliar fotografía de " + text(product.name));
    const image = makeElement("img", "maison-hero-slide__image");
    image.src = imageUrl;
    image.alt = text(product.name);
    image.loading = index === 0 ? "eager" : "lazy";
    image.decoding = "async";
    image.draggable = false;
    imageTrigger.append(image);
    const signature = makeElement("span", "maison-hero-slide__signature", "MAISON JB");
    media.append(backdrop, glow, imageTrigger, signature);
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
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const imageTrigger = target?.closest(".maison-hero-slide__image-trigger");
    if (target?.closest("button, a") && !imageTrigger) return;
    if (event.isPrimary === false || (event.pointerType === "mouse" && event.button !== 0)) return;
    suppressImageClickUntil = 0;
    pointerStart = { x: event.clientX, y: event.clientY };
  });
  carousel.addEventListener("pointerup", event => {
    if (!pointerStart) return;
    const deltaX = event.clientX - pointerStart.x;
    const deltaY = event.clientY - pointerStart.y;
    pointerStart = null;
    if (Math.abs(deltaX) < 48 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return;
    // A drag across the photo should change slides, not accidentally open the
    // full-screen viewer when the browser dispatches its follow-up click.
    suppressImageClickUntil = Date.now() + 700;
    activate(activeIndex + (deltaX < 0 ? 1 : -1));
  });
  carousel.addEventListener("pointercancel", () => { pointerStart = null; });
  carousel.addEventListener("click", event => {
    if (Date.now() >= suppressImageClickUntil) return;
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    if (!target?.closest(".maison-hero-slide__image-trigger")) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);

  // Automatic rotation is user-controlled through the visible Pause/Play button.
  // The interval stays at 4.5 seconds; reduced-motion users start paused by default.
  carousel.dataset.autoplayInterval = "4500";
  const autoplayTimer = window.setInterval(() => {
    if (!carousel.isConnected) {
      window.clearInterval(autoplayTimer);
      return;
    }
    if (!autoplayPaused) activate(activeIndex + 1);
  }, 4500);

  carousel.append(slidesHost, selector, controls);
  const existingTitle = staticContent?.querySelector(".hero-image-art");
  if (existingTitle) existingTitle.alt = "MAISON JB. Tu estilo, tu esencia.";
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
    const button = makeButton(text(product.name), "storefront-fragrance-nav__item", () => {
      if (!active) onSelect(slug);
    });
    if (active) button.classList.add("is-active");
    button.setAttribute("aria-current", active ? "true" : "false");
    button.setAttribute("aria-label", (active ? "Fragancia actual: " : "Ver fragancia: ") + text(product.name));
    button.append(makeElement("small", "", String(index + 1).padStart(2, "0")));
    listHost.append(button);
  }
  nav.append(header, listHost);
  target.prepend(nav);
  return true;
}
