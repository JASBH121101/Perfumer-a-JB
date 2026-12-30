// Select the API by exact deployed hostname so only the two approved
// Pages Preview aliases use isolated staging; production and hash URLs stay live.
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
