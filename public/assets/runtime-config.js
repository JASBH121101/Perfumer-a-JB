// Select the API by exact Pages preview hostname. Production and every
// unapproved alias remain pinned to the production Worker.
// Never place credentials or database connection strings in this browser file.
const STAGING_PREVIEW_HOSTS = new Set([
  "feature-maison-jb-featured-p.perfumeria-jb.pages.dev",
  "feature-purchase-intake-unli.perfumeria-jb.pages.dev"
]);
const PRODUCTION_API_BASE_URL = "https://perfumeria-jb-stage.jaredblancoh19.workers.dev/api/";
const STAGING_API_BASE_URL = "https://perfumeria-jb-staging.jaredblancoh19.workers.dev/api/";
const isApprovedStagingPreview = STAGING_PREVIEW_HOSTS.has(
  String(window.location.hostname || "").trim().toLowerCase(),
);

window.PERFUMERIA_CONFIG = Object.freeze({
  apiBaseUrl: isApprovedStagingPreview ? STAGING_API_BASE_URL : PRODUCTION_API_BASE_URL,
});
