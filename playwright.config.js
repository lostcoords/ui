// Browser tests run against the static docs export (bin/rails kiln:build), served by kiln:serve:
// the same bytes ui.lostcoords.com serves, with no page rendering in the test path.
//
//   bin/browser-test                        build the export, then every kit spec in three engines
//   bin/browser-test menu --project=webkit  one spec, one engine
//   BASE_URL=https://ui.localhost npx playwright test   reuse a running server
//   bin/browser-test --project=htmx         the htmx host, on the site bin/browser-test builds from the cases
import { availableParallelism } from "node:os"
import { defineConfig, devices } from "@playwright/test"

const port = process.env.PORT || "4318"
const baseURL = process.env.BASE_URL || `http://127.0.0.1:${port}`
// The htmx project has its own site and server (test/browser/htmx): the cases' static pages, the htmx
// entry bundled with splitting, and a fixture server for the swaps. HTMX_ONLY (bin/browser-test sets it
// for --project=htmx) leaves out the docs server, and puts the site on PORT itself; HTMX_NONE (set for a
// run without the htmx project) leaves out the htmx server.
const htmxOnly = Boolean(process.env.HTMX_ONLY)
const htmxPort = process.env.HTMX_PORT || (htmxOnly ? port : String(Number(port) + 1))
const htmxURL = `http://127.0.0.1:${htmxPort}`
// The Turbo site (the same pages under Turbo) is served on the port after the htmx one. The interactions of the case
// files (test/browser/cases.spec.js) run on it in the three engines, and on the htmx site in the htmx project: each
// project says its `host` and the `site` it runs on. HTMX_ONLY and HTMX_NONE leave it out, as they leave out the docs.
const turboPort = process.env.TURBO_PORT || String(Number(htmxPort) + 1)
const turboURL = `http://127.0.0.1:${turboPort}`
const htmx = /test\/browser\/(htmx\/[^/]+|cases|budgets)\.spec\.js$/
const kit = /test\/browser\/[^/]+\.spec\.js$/
const docs = /test\/docs\/browser\/[^/]+\.spec\.js$/

export default defineConfig({
  testDir: "test",
  outputDir: "test/dummy/tmp/browser-test",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // No retries: a retry hides the race it was added for. bin/ci reruns a failure once
  // (RERUN_FAILED=1 bin/browser-test), and a test that then passes is named as flaky, to fix.
  retries: 0,
  // WORKERS sets the count. Locally it is the cores less two, so a run leaves a shared machine room
  // to work; CI keeps Playwright's own default.
  workers: process.env.WORKERS ? Number(process.env.WORKERS) : process.env.CI ? undefined : Math.max(2, availableParallelism() - 2),
  // Waits are on state, so a long limit costs nothing when the state comes and only slows a real failure. A
  // loaded machine (load 50, a dozen WebKit tests timing out in one burst) is why they are not tighter.
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["github"], ["list"]] : [["list"]],
  use: {
    baseURL,
    viewport: { width: 1440, height: 900 },
    ignoreHTTPSErrors: true,
    trace: "retain-on-failure",
    actionTimeout: 10_000,
  },
  projects: [
    { name: "chromium", testMatch: kit, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, host: "turbo", site: turboURL } },
    { name: "webkit", testMatch: kit, use: { ...devices["Desktop Safari"], viewport: { width: 1440, height: 900 }, host: "turbo", site: turboURL } },
    { name: "firefox", testMatch: kit, use: { ...devices["Desktop Firefox"], viewport: { width: 1440, height: 900 }, host: "turbo", site: turboURL } },
    // The docs site's own features: its picker, palette and search.
    { name: "docs", testMatch: docs, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    // The htmx host, in Chromium: the widget specs on the cases' pages, the work budgets, the swaps.
    {
      name: "htmx",
      testMatch: htmx,
      use: { ...devices["Desktop Chrome"], baseURL: htmxURL, viewport: { width: 1440, height: 900 }, host: "htmx", site: htmxURL },
    },
  ],
  webServer: [
    process.env.BASE_URL || htmxOnly
      ? undefined
      : {
          command: "bin/rails kiln:serve",
          env: { PORT: port, BIND: "127.0.0.1" },
          url: baseURL,
          reuseExistingServer: false,
          timeout: 120_000,
        },
    process.env.HTMX_NONE
      ? undefined
      : {
      command: `node test/browser/htmx/server.mjs test/dummy/tmp/htmx-site ${htmxPort}`,
      url: `${htmxURL}/ready`,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    process.env.HTMX_NONE || htmxOnly
      ? undefined
      : {
          command: `node test/browser/htmx/server.mjs test/dummy/tmp/turbo-site ${turboPort}`,
          url: `${turboURL}/ready`,
          reuseExistingServer: false,
          timeout: 30_000,
        },
  ].filter(Boolean),
})
