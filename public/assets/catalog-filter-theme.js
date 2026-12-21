(() => {
  const KEY = "maison-jb-catalog-filter-theme";
  const body = document.body;
  const button = document.getElementById("catalog-theme-toggle");
  if (!body || !button) return;

  const valid = value => value === "light" || value === "dark";
  const requestedTheme = new URLSearchParams(window.location.search).get("catalog-theme");
  let theme = valid(requestedTheme) ? requestedTheme : "dark";
  try {
    const saved = localStorage.getItem(KEY);
    if (!valid(requestedTheme) && valid(saved)) theme = saved;
    if (valid(requestedTheme)) localStorage.setItem(KEY, requestedTheme);
  } catch (_) {}

  const apply = next => {
    theme = valid(next) ? next : "dark";
    body.dataset.catalogTheme = theme;
    const isLight = theme === "light";
    button.setAttribute("aria-pressed", String(isLight));
    button.setAttribute("aria-label", isLight ? "Cambiar al tema oscuro" : "Cambiar al tema claro");
    button.title = isLight ? "Cambiar al tema oscuro" : "Cambiar al tema claro";
    const icon = button.querySelector(".catalog-theme-toggle__icon");
    const label = button.querySelector(".catalog-theme-toggle__text");
    if (icon) icon.textContent = isLight ? "☾" : "☼";
    if (label) label.textContent = isLight ? "Tema oscuro" : "Tema claro";
  };

  apply(theme);
  button.addEventListener("click", () => {
    const next = theme === "dark" ? "light" : "dark";
    apply(next);
    try { localStorage.setItem(KEY, next); } catch (_) {}
  });
})();