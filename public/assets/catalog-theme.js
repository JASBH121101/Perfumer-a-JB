(() => {
  const STORAGE_KEY = "maison-jb-catalog-filter-theme";
  const root = document.documentElement;
  const body = document.body;
  const button = document.getElementById("catalog-theme-toggle");
  if (!root || !body || !button) return;

  const isTheme = value => value === "light" || value === "dark";
  const requestedTheme = new URLSearchParams(window.location.search).get("catalog-theme");
  let theme = isTheme(requestedTheme) ? requestedTheme : "dark";

  try {
    const savedTheme = localStorage.getItem(STORAGE_KEY);
    if (!isTheme(requestedTheme) && isTheme(savedTheme)) theme = savedTheme;
    if (isTheme(requestedTheme)) localStorage.setItem(STORAGE_KEY, requestedTheme);
  } catch (_) {
    // Theme remains usable when storage is unavailable.
  }

  const applyTheme = nextTheme => {
    theme = isTheme(nextTheme) ? nextTheme : "dark";
    root.dataset.theme = theme;
    body.dataset.theme = theme;
    body.dataset.catalogTheme = theme;

    const isLight = theme === "light";
    button.setAttribute("aria-pressed", String(isLight));
    button.setAttribute("aria-label", isLight ? "Cambiar al tema oscuro" : "Cambiar al tema claro");
    button.title = isLight ? "Cambiar al tema oscuro" : "Cambiar al tema claro";

    const icon = button.querySelector(".catalog-theme-toggle__icon");
    const label = button.querySelector(".catalog-theme-toggle__text");
    if (icon) icon.textContent = isLight ? "☾" : "☼";
    if (label) label.textContent = isLight ? "Tema oscuro" : "Tema claro";

    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = isLight ? "#F7F3EB" : "#111114";
  };

  applyTheme(theme);
  button.addEventListener("click", () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
    try {
      localStorage.setItem(STORAGE_KEY, nextTheme);
    } catch (_) {
      // The current page still changes theme even if persistence is blocked.
    }
  });
})();