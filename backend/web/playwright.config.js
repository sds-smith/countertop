import { defineConfig } from "@playwright/test";

const assetRoot = process.env.COUNTERTOP_WEB_ASSET_ROOT ?? ".";
if (![".", "dist"].includes(assetRoot)) {
  throw new Error("COUNTERTOP_WEB_ASSET_ROOT must be '.' or 'dist'");
}

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.js",
  timeout: 15_000,
  fullyParallel: false,
  outputDir: "./node_modules/.cache/playwright-results",
  reporter: "line",
  use: {
    baseURL: "http://127.0.0.1:4173",
    browserName: "chromium",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `python3 -c "from http.server import *; R='${assetRoot}'; H=type('H',(SimpleHTTPRequestHandler,),{'translate_path':lambda s,p:SimpleHTTPRequestHandler.translate_path(s,f'/{R}/index.html' if p=='/' else f'/{R}/'+p.removeprefix('/assets/') if p.startswith('/assets/') else p)}); ThreadingHTTPServer(('127.0.0.1',4173),H).serve_forever()"`,
    port: 4173,
    reuseExistingServer: false,
  },
});
