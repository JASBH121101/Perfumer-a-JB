let scheduledFrame = 0;
const $ = selector => document.querySelector(selector);
function updateAdvisorFabObstruction() {
  const fab = $("#advisor-fab");
  if (!fab) return;
  const fabRect = fab.getBoundingClientRect();
  const mobile = window.matchMedia("(max-width: 650px)").matches;
  const mobileControls = mobile
    ? ["#search", "#segment-filter-wrap", "#category-filter-wrap"].map($).filter(Boolean)
    : [];
  // The fixed advisor must never cover a product card's full clickable hit target.
  // This check runs at every viewport; filter controls are an additional mobile-only guard.
  const obstructionTargets = [
    ...document.querySelectorAll(".product-open"),
    ...mobileControls,
  ];
  const obstructed = obstructionTargets.some(node => {
    const style = getComputedStyle(node);
    if (node.hidden || style.display === "none" || style.visibility === "hidden") return false;
    const box = node.getBoundingClientRect();
    return box.width > 0 && box.height > 0 &&
      fabRect.left < box.right && fabRect.right > box.left &&
      fabRect.top < box.bottom && fabRect.bottom > box.top;
  });
  fab.dataset.obstructed = obstructed ? "true" : "false";
  fab.setAttribute("aria-hidden", obstructed ? "true" : "false");
  fab.tabIndex = obstructed ? -1 : 0;
  if (obstructed && document.activeElement === fab) fab.blur();
}
export function scheduleAdvisorFabObstructionCheck() {
  if (scheduledFrame) cancelAnimationFrame(scheduledFrame);
  scheduledFrame = requestAnimationFrame(() => {
    scheduledFrame = 0;
    updateAdvisorFabObstruction();
  });
}
window.addEventListener("scroll", scheduleAdvisorFabObstructionCheck, { passive: true });
window.addEventListener("resize", scheduleAdvisorFabObstructionCheck, { passive: true });
