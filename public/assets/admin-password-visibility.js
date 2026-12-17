/**
 * Standalone Admin password visibility control.
 * Kept independent from admin-v2.js so a failure in the large Admin module
 * cannot leave the login/setup password controls inert.
 */
document.addEventListener("click", event => {
  const origin = event.target;
  if (!(origin instanceof Element)) return;

  const button = origin.closest("button[data-visibility-target]");
  if (!(button instanceof HTMLButtonElement)) return;

  const targetId = button.getAttribute("data-visibility-target");
  if (!targetId) return;

  const input = document.getElementById(targetId);
  if (!(input instanceof HTMLInputElement)) return;

  event.preventDefault();

  const shouldReveal = input.type === "password";
  input.type = shouldReveal ? "text" : "password";
  button.textContent = shouldReveal ? "Ocultar" : "Mostrar";
  button.setAttribute("aria-pressed", String(shouldReveal));
});
