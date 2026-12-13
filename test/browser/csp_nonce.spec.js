// engines: chromium: a response header and the script tags it nonces (ENGINES=differing leaves it out of WebKit and Firefox)
// An app with a Content Security Policy gives each response a fresh script nonce, as all three
// host apps do (->(request) { SecureRandom.base64(16) }). Turbo runs a new page's <body> scripts
// again on every visit, Back and refresh, with the new response's nonce, while the document keeps
// the first response's policy: any inline script the kit renders in <body> then breaks every visit.
// The docs export has no policy, so each HTML response here is given one with a nonce of its own,
// on every <script> and in the csp-nonce meta Turbo reads, as a Rails app with a nonce generator
// renders them.
import { expect, ready, test, visit } from "./support.js"

let responses = 0

// headModule: { path, name } adds the module the importmap names to the head's list on that page,
// so its head script differs from the last page's by more than its nonce, as a page with an entry
// point of its own does.
async function servePerRequestNonce(page, { headModule } = {}) {
  await page.route(
    (url) => url.pathname === "/" || url.pathname.startsWith("/components/"),
    async (route) => {
      const response = await route.fetch()
      if (!response.headers()["content-type"]?.includes("text/html"))
        return route.fulfill({ response })

      const nonce = `nonce${++responses}${Date.now()}`
      let body = (await response.text())
        .replaceAll(/<script(?=[\s>])/g, `<script nonce="${nonce}"`)
        .replace("<head>", `<head><meta name="csp-nonce" content="${nonce}">`)
      if (headModule?.path === new URL(route.request().url()).pathname) {
        const importmap = body.match(/<script[^>]*type="importmap"[^>]*>([\s\S]*?)<\/script>/)[1]
        const url = JSON.parse(importmap).imports[headModule.name]
        body = body.replace(/(<script[^>]* data-(?:lc-preload-)?modules=")/, `$1${url} `)
      }
      await route.fulfill({
        response,
        body,
        headers: {
          ...response.headers(),
          "content-security-policy": `script-src 'self' 'nonce-${nonce}'`,
        },
      })
    },
  )
}

// Every policy violation and console error the page reports, across Turbo visits.
async function recordViolations(page) {
  const errors = []
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text())
  })
  await page.addInitScript(() => {
    window.violations = []
    document.addEventListener("securitypolicyviolation", (event) => {
      window.violations.push(`${event.violatedDirective}: ${event.blockedURI} ${event.sample}`)
    })
  })
  return async () => [...(await page.evaluate(() => window.violations)), ...errors]
}

const turbo = (page, go) =>
  page.evaluate(
    (go) =>
      new Promise((done) => {
        document.addEventListener("turbo:load", done, { once: true })
        if (go === "back") history.back()
        else if (go === "refresh") window.Turbo.session.refresh(location.href)
        else window.Turbo.visit(go)
      }),
    go,
  )

test("a Turbo visit, Back and a refresh run no script the page's policy refuses", async ({
  page,
}) => {
  await servePerRequestNonce(page)
  const violations = await recordViolations(page)
  await visit(page, "components/tabs")
  expect(await violations()).toEqual([])

  await turbo(page, "/components/dialog")
  await expect(page.locator("h1")).toHaveText("Dialog")
  await ready(page)
  await turbo(page, "back")
  await expect(page.locator("h1")).toHaveText("Tabs")
  await turbo(page, "refresh")
  await ready(page)

  expect(await violations()).toEqual([])
})

test("a Turbo visit under a per-request nonce still preloads the next page's controllers", async ({
  page,
}) => {
  await servePerRequestNonce(page)
  await visit(page, "components/tabs")
  await turbo(page, "/components/dialog")
  await ready(page)

  const preloaded = await page.evaluate(() =>
    [...document.querySelectorAll("link[rel=modulepreload]")].map(({ href }) => href),
  )
  expect(preloaded).toContainEqual(expect.stringMatching(/\/lc_sheet_controller-\w+\.js$/))
})

test("a visit to a page whose head list differs runs no script the policy refuses, and preloads that list", async ({
  page,
}) => {
  const headModule = { path: "/components/dialog", name: "controllers/lc_emoji_picker_controller" }
  await servePerRequestNonce(page, { headModule })
  const violations = await recordViolations(page)
  await visit(page, "components/tabs")
  await turbo(page, headModule.path)
  await expect(page.locator("h1")).toHaveText("Dialog")
  await ready(page)

  expect(await violations()).toEqual([])
  expect(
    await page.evaluate(
      () => document.querySelectorAll('link[rel="modulepreload"][href*="lc_emoji_picker"]').length,
    ),
  ).toBe(1)
})
