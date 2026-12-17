// Read-only Admin bootstrap diagnostics. No credentials, tokens or form data are collected.
(() => {
  "use strict";

  const STATE_KEY = "__MAISON_JB_BOOT_DIAGNOSTICS__";
  const state = {
    installed: true,
    phase: "diagnostics-installed",
    installedAt: Date.now(),
    coreScriptLoad: "not-observed",
    coreModuleUrl: "",
    records: [],
  };
  globalThis[STATE_KEY] = state;

  function safePath(value) {
    if (!value) return "";
    try {
      const url = new URL(String(value), window.location.href);
      return url.pathname;
    } catch {
      return "";
    }
  }

  function safeMessage(value) {
    return String(value ?? "Error sin mensaje")
      .replace(/\bBearer\s+[^\s]+/giu, "Bearer [redacted]")
      .replace(/https?:\/\/[^\s)]+/giu, "[URL]")
      .replace(/[\r\n\t]+/gu, " ")
      .slice(0, 220);
  }

  function show(record) {
    if (globalThis.__MAISON_JB_ADMIN_BOOTSTRAPPED__ === true) return;
    const node = document.getElementById("login-message");
    if (!node) return;

    const location = record.file
      ? " · " + record.file + (record.line ? ":" + record.line : "")
      : "";
    node.textContent = "Error real de arranque (" + record.kind + "): " +
      record.message + location;
    node.style.color = "#a34436";
    node.dataset.startupError = "true";
    node.dataset.diagnosticCode = record.kind;
  }

  function report(kind, message, source = "", line = 0, column = 0) {
    if (globalThis.__MAISON_JB_ADMIN_BOOTSTRAPPED__ === true) return;
    const record = {
      kind: safeMessage(kind),
      message: safeMessage(message),
      file: safePath(source),
      line: Number.isFinite(Number(line)) ? Number(line) : 0,
      column: Number.isFinite(Number(column)) ? Number(column) : 0,
      phase: String(state.phase || "unknown").slice(0, 80),
      at: Date.now(),
    };
    state.records.push(record);
    if (state.records.length > 5) state.records.shift();
    state.lastError = record;
    state.phase = "error:" + record.kind;
    show(record);
    try {
      console.error("[MAISON JB bootstrap diagnostic]", record);
    } catch {
      // Diagnostic reporting must never interrupt the Admin page.
    }
  }

  window.addEventListener("error", event => {
    const target = event?.target;
    if (target && target !== window) {
      if (target.tagName === "SCRIPT") {
        const file = safePath(target.src);
        if (target.id === "admin-core-module" || /\/admin-v2\.js$/u.test(file)) {
          state.coreScriptLoad = "error";
          report("module-load", "No se pudo descargar o evaluar el módulo principal.", target.src);
        }
      }
      return;
    }
    report(
      "javascript",
      event?.message || event?.error?.message || "Excepción JavaScript no identificada.",
      event?.filename,
      event?.lineno,
      event?.colno,
    );
  }, true);

  window.addEventListener("unhandledrejection", event => {
    const reason = event?.reason;
    const message = reason instanceof Error
      ? reason.message
      : (typeof reason === "string" ? reason : "Una promesa de inicialización fue rechazada.");
    const stack = reason instanceof Error ? reason.stack || "" : "";
    const match = stack.match(/(?:https?:\/\/[^\s)]+|\/[^\s)]+):(\d+):(\d+)/u);
    report(
      "promise",
      message,
      match?.[0]?.replace(/:\d+:\d+$/u, "") || "",
      match?.[1] || 0,
      match?.[2] || 0,
    );
  }, true);

  function attachCoreScriptObserver() {
    const script = document.getElementById("admin-core-module");
    if (!script || script.dataset.diagnosticObserved === "true") return;
    script.dataset.diagnosticObserved = "true";
    state.coreModuleUrl = safePath(script.src);
    state.coreScriptLoad = "observed";
    script.addEventListener("load", () => {
      state.coreScriptLoad = "loaded";
      if (globalThis.__MAISON_JB_ADMIN_BOOTSTRAPPED__ !== true) {
        state.phase = "module-loaded-without-bootstrap";
      }
    }, { once: true });
  }

  function observeDocumentReadyState() {
    if (document.readyState === "interactive" || document.readyState === "complete") {
      attachCoreScriptObserver();
    }
  }

  document.addEventListener("readystatechange", observeDocumentReadyState);
  observeDocumentReadyState();
})();
