// Frontends on GitHub Pages and Cloudflare Pages use the isolated staging API Worker.
// Do not put credentials or database connection strings in this public file.
window.PERFUMERIA_CONFIG = Object.freeze({
  apiBaseUrl: "https://perfumeria-jb-stage.jaredblancoh19.workers.dev/api/",
});
