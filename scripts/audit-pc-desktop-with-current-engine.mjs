import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const packageRoot = process.env.JB_EXPERT_QA_DESKTOP_PACKAGE;
const outputPath = resolve(process.env.PC_DESKTOP_OUTPUT ??
  ".jb-expert-qa/reports/pc-desktop-visual-audit.json");
const screenshotRoot = resolve(process.env.PC_DESKTOP_EVIDENCE ??
  ".jb-expert-qa/reports/pc-desktop-visual-evidence");
const targetInput = process.env.PC_DESKTOP_TARGETS_JSON ?? "";

if (!packageRoot) throw new Error("JB_EXPERT_QA_DESKTOP_PACKAGE is required.");
const isolatedEnginePath = resolve(packageRoot, "src/index.js");
const isolatedPackageVersionPath = resolve(packageRoot, "package-version.js");
const [isolatedEngine, isolatedPackageVersion] = await Promise.all([
  import(pathToFileURL(isolatedEnginePath).href),
  import(pathToFileURL(isolatedPackageVersionPath).href)
]);
const { auditViewports } = isolatedEngine;
assert.equal(isolatedPackageVersion.EXPERT_QA_PACKAGE_VERSION, "0.4.0",
  "The visual audit must run the isolated @jb/expert-qa 0.4.0 package.");
assert.equal(typeof auditViewports, "function",
  "The isolated current JB Expert QA package must export auditViewports.");
let targets;
try {
  targets = JSON.parse(targetInput);
} catch (error) {
  throw new Error("PC_DESKTOP_TARGETS_JSON must be valid JSON: " + error.message);
}
assert.ok(Array.isArray(targets) && targets.length >= 2,
  "At least the production storefront and isolated preview targets are required.");

const viewports = [
  { name: "desktop-breakpoint-1280", width: 1280, height: 900 },
  { name: "desktop-reference-1365", width: 1365, height: 900 },
  { name: "desktop-1440", width: 1440, height: 900 },
  { name: "wide-desktop-1920", width: 1920, height: 1080 }
];
const themes = ["light", "dark"];
const preserveTerms = [
  "MAISON JB", "NEXORA", "Gourmand", "EDP", "EDT", "WhatsApp",
  "PDF", "Body Mist", "Passkey"
];

for (const target of targets) {
  assert.equal(typeof target.name, "string");
  assert.match(target.name, /^[a-z0-9-]{3,48}$/u);
  const parsed = new URL(target.url);
  assert.ok(["http:", "https:"].includes(parsed.protocol), "Only HTTP(S) targets are allowed.");
  const isLocal = ["127.0.0.1", "localhost"].includes(parsed.hostname);
  assert.equal(target.allowPrivateNetworks === true, isLocal,
    "Private-network access is permitted only for the local synthetic preview.");
  assert.ok(target.pageSetup === undefined || target.pageSetup === "synthetic-admin-login",
    "Only the approved synthetic Admin login fixture is supported.");
  if (target.pageSetup === "synthetic-admin-login") {
    assert.equal(isLocal, true, "Synthetic Admin authentication is restricted to the local isolated preview.");
    assert.equal(target.name, "admin-authenticated-preview",
      "The synthetic login fixture is reserved for the authenticated Admin preview target.");
  }
}

const syntheticAdminPageSetup = {
  beforeNavigate: async ({ page }) => {
    await page.route("**/api/auth/login", async (route) => {
      let body = {};
      try { body = route.request().postDataJSON() || {}; } catch {}
      if (body.username === "qa-owner" && body.password === "Synthetic-Password-123!") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            sessionToken: "synthetic-qa-session",
            user: { id: "qa-owner", username: "qa-owner", displayName: "Cuenta de prueba" }
          })
        });
        return;
      }
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ message: "Credenciales inválidas en laboratorio." })
      });
    });
  },
  afterNavigate: async ({ page }) => {
    await page.locator("#login-panel").waitFor({ state: "visible", timeout: 10000 });
    await page.locator('#login-form [name="username"]').fill("qa-owner");
    await page.locator('#login-form [name="password"]').fill("Synthetic-Password-123!");
    await page.locator('#login-form button[type="submit"]').click();
    await page.waitForFunction(() =>
      Boolean(document.querySelector("#dashboard") &&
        !document.querySelector("#dashboard").hidden), null, { timeout: 15000 });
    await page.waitForFunction(() => {
      const dashboard = document.querySelector("#dashboard");
      const navigation = document.querySelector(".admin-nav");
      return navigation?.dataset.initialized === "true" &&
        dashboard?.dataset.operationNavigationInitialized === "true" &&
        dashboard?.dataset.activeRoute === "home" &&
        dashboard?.dataset.activeModule === "home";
    }, null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => sessionStorage.getItem("jb_session_token")),
      "synthetic-qa-session", "Admin audit must use only the local synthetic session fixture.");
  }
};

await mkdir(resolve(outputPath, ".."), { recursive: true });
await mkdir(screenshotRoot, { recursive: true });

const results = [];
for (const target of targets) {
  const screenshotDir = resolve(screenshotRoot, target.name);
  const report = await auditViewports(target.url, {
    viewports,
    themes,
    screenshotDir,
    screenshotFullPage: false,
    targetLanguage: "es",
    preserveTerms,
    allowPrivateNetworks: target.allowPrivateNetworks === true,
    interactionExploration: false,
    pageSetup: target.pageSetup === "synthetic-admin-login" ? syntheticAdminPageSetup : null,
    timeout: 30000
  });

  const viewportsReport = (report.viewports ?? []).map((item) => ({
    name: item.name,
    theme: item.theme,
    viewport: item.viewport,
    passed: item.passed,
    score: item.score,
    screenshotPath: item.screenshotPath,
    findings: (item.findings ?? []).map((finding) => ({
      id: finding.id,
      title: finding.title,
      description: finding.description,
      severity: finding.severity,
      classification: finding.classification,
      location: finding.location,
      evidence: finding.evidence,
      recommendation: finding.recommendation
    })),
    evidence: {
      pageErrors: item.evidence?.pageErrors ?? null,
      failedRequests: item.evidence?.failedRequests ?? null,
      httpErrors: item.evidence?.httpErrors ?? null,
      blockedRequests: item.evidence?.blockedRequests ?? null,
      axeViolations: item.evidence?.axeViolations ?? null,
      axeScanCompleted: item.evidence?.axeScanCompleted ?? null,
      textNodeScan: item.evidence?.textNodeScan ?? null,
      wordWrapMetrics: item.evidence?.wordWrapMetrics ?? [],
      buttonLabelMetrics: item.evidence?.buttonLabelMetrics ?? [],
      interactiveTargetMetrics: item.evidence?.interactiveTargetMetrics ?? [],
      sidebarViewportMetrics: item.evidence?.sidebarViewportMetrics ?? [],
      typographyMetrics: item.evidence?.typographyMetrics ?? [],
      viewportOverflow: item.evidence?.viewportOverflow ?? null,
      containerMetrics: item.evidence?.containerMetrics ?? [],
      contrastSummary: item.evidence?.contrastSummary ?? null
    }
  }));
  const passed = report.passed === true;
  const result = {
    name: target.name,
    url: report.target?.url ?? target.url,
    executionProfile: "pc-desktop-visual-current-engine",
    engineVersion: report.version,
    passed,
    summary: report.summary,
    viewports: viewportsReport
  };
  results.push(result);

  console.log(JSON.stringify({
    target: target.name,
    url: result.url,
    passed,
    viewports: report.summary?.viewportsChecked ?? viewportsReport.length,
    passedViewports: report.summary?.passedViewports ?? viewportsReport.filter((item) => item.passed).length,
    failedViewports: report.summary?.failedViewports ?? viewportsReport.filter((item) => !item.passed).length,
    totalFindings: report.summary?.totalFindings ??
      viewportsReport.reduce((sum, item) => sum + item.findings.length, 0),
    sidebarViewportIssues: viewportsReport.reduce((sum, item) =>
      sum + (item.findings ?? []).filter((finding) =>
        finding.id?.startsWith("UIUX-029-") || finding.title?.toLowerCase().includes("sidebar")).length, 0),
    undersizedInteractiveTargets: viewportsReport.reduce((sum, item) =>
      sum + (item.evidence?.interactiveTargetMetrics?.length ?? 0), 0),
    screenshots: screenshotDir
  }));
}

const output = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  engineSource: {
    repository: "JASBH121101/JB-Expert-QA",
    commit: "02f9c6b1b0f4631f82383d1119c997c36509fd73",
    monorepoVersion: "0.8.0",
    packageVersion: "0.4.0"
  },
  matrix: { viewports, themes, interactionsEnabled: false },
  targets: results,
  passed: results.every((result) => result.passed)
};
await writeFile(outputPath, JSON.stringify(output, null, 2) + "\n", "utf8");
console.log("PC desktop report: " + outputPath);
console.log("Overall result: " + (output.passed ? "PASS" : "FAIL"));
if (!output.passed) process.exitCode = 1;
