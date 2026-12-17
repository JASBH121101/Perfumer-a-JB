// Independent classic-script watchdog: this still runs if an ES module fails to load.
(() => {
  const STARTUP_TEXT = "Preparando el acceso seguro…";
  const WATCHDOG_DELAY_MS = 15000;

  const start = () => {
    const message = document.getElementById("login-message");
    if (!message) return;

    window.setTimeout(() => {
      if (globalThis.__MAISON_JB_ADMIN_BOOTSTRAPPED__ === true) return;
      if (message.textContent?.trim() !== STARTUP_TEXT) return;

      const authModuleReady = globalThis.__MAISON_JB_ADMIN_AUTH_UI_READY__ === true;
      message.textContent = authModuleReady
        ? "La interfaz de administración no terminó de iniciar. Recargá esta pantalla con conexión estable. No se modificaron tu contraseña ni tus llaves de acceso."
        : "No se pudo cargar el controlador de acceso. Recargá la pantalla con conexión estable. No se modificaron tu contraseña ni tus llaves de acceso.";
      message.style.color = "#a34436";
      message.dataset.startupError = "true";
    }, WATCHDOG_DELAY_MS);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
