import { defineConfig } from "@playwright/test";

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
    command:
      "python3 -c \"from http.server import *; H=type('H',(SimpleHTTPRequestHandler,),{'translate_path':lambda s,p:SimpleHTTPRequestHandler.translate_path(s,'/index.html' if p=='/' else p.removeprefix('/assets'))}); ThreadingHTTPServer(('127.0.0.1',4173),H).serve_forever()\"",
    port: 4173,
    reuseExistingServer: false,
  },
});
