// The page budgets an app holds its own pages to (lib/lostcoords/ui/test/page_budget.mjs, and
// page_assertions.rb for Capybara), on the docs pages: a page within its budgets passes, and each
// measure over its budget fails with what caused it.
import { spawn, spawnSync } from "node:child_process"
import { once } from "node:events"
import { readFileSync } from "node:fs"
import { createServer } from "node:http"
import { gzipSync } from "node:zlib"
import { assertPage } from "../../lib/lostcoords/ui/test/page_budget.mjs"
import { assertFixturePage } from "./page_budget/fixture.js"
import { expect, test, visit } from "./support.js"

test.skip(({ browserName }) => browserName !== "chromium", "Chromium's timings are the measures")

const source = readFileSync(new URL("./page_budget/app_module.js", import.meta.url), "utf8")
const lineOf = (text) => source.split("\n").findIndex((line) => line.includes(text)) + 1

// The page loads the module from where Propshaft would serve an app's controller.
async function withAppModule(page) {
  await page.route("**/assets/controllers/page_probe.js", (route) =>
    route.fulfill({ contentType: "text/javascript", body: source }),
  )
  await page.addScriptTag({
    type: "module",
    content: `import * as probe from "/assets/controllers/page_probe.js"; window.pageProbe = probe`,
  })
  await page.waitForFunction(() => window.pageProbe)
}

// The size budgets only, for the tests of one other measure.
const only = (budget) => ({
  htmlBytes: null,
  elements: null,
  controllers: null,
  work: false,
  ...budget,
})

// Loose on purpose: this tests that a page under its budgets passes, not what the docs pages weigh
// (that is PAGE_BUDGETS in performance.spec.js).
test("a docs page within its budgets passes, and gives its measures", {
  tag: "@page-budget",
}, async ({ page }) => {
  await visit(page, "components/menu")
  const measures = await assertFixturePage(page, {
    htmlBytes: 400_000,
    elements: 4_000,
    controllers: 40,
  })
  expect(measures).toMatchObject({ cls: 0, largestImage: null })
  expect(measures.longTasks).toBeGreaterThanOrEqual(0)
  expect(measures.elements).toBeGreaterThan(1_000)
})

test("a page over its size budgets fails, naming what holds most of it and its controllers", async ({
  page,
}) => {
  await visit(page, "stress/carousel")
  await expect(
    assertPage(page, only({ htmlBytes: 50_000, elements: 500, controllers: 10 })),
  ).rejects.toThrow(
    new RegExp(
      [
        "the HTML is [\\d,]+ bytes, over the budget of 50,000; <main id='stress'[^>]*> holds \\d+% of it in \\d+ children",
        "the page has [\\d,]+ elements, over the budget of 500; <main id='stress'[^>]*> holds [\\d,]+ of them in \\d+ children",
        "the page names 6\\d Stimulus controllers, over the budget of 10: lc-carousel ×60",
      ].join("\\n- "),
    ),
  )
})

test("a cold load reports encoded asset bytes and names the largest file over budget", {
  tag: "@page-budget",
}, async ({ browser }) => {
  // Both origins are local servers. Keep Chromium's HTTP cache on for the warm control.
  const context = await browser.newContext()
  const page = await context.newPage()
  const source = `export const place = ${JSON.stringify("café ".repeat(150))}`
  const module = gzipSync(source)
  const stylesheet = `@font-face { font-family: Budget; src: url(display); }
    body { font-family: Budget }`
  const image = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"/>'
  const font = Buffer.from("wOF2")
  const data = '{"places":[]}'
  const foreign = createServer((request, response) => {
    if (request.url === "/results") {
      response
        .writeHead(200, {
          "content-type": "application/json",
          "access-control-allow-origin": "*",
          "timing-allow-origin": "*",
        })
        .end(data)
    } else {
      response.writeHead(200, { "content-type": "image/svg+xml" }).end(image)
    }
  })
  await once(foreign.listen(0, "127.0.0.1"), "listening")
  const cdn = `http://127.0.0.1:${foreign.address().port}`
  const assets = {
    "places.html": {
      contentType: "text/html",
      body: `<!doctype html>
        <link rel="modulepreload" href="/budget-assets/places">
        <link rel="preload" as="font" href="/budget-assets/body" type="font/woff2" crossorigin>
        <link rel="preload" as="script" href="/budget-assets/poster.js" media="not all">
        <link rel="stylesheet" href="/budget-assets/places.css">
        <script type="module" src="/budget-assets/places"></script>
        <script>
          fetch("/budget-assets/results.js");
          fetch("/budget-assets/offsite");
        </script>
        <img src="/budget-assets/poster.js" alt="">
        <img src="${cdn}/remote.svg" alt="">
        <p>Places</p>`,
    },
    places: {
      contentType: "text/javascript",
      headers: { "content-encoding": "gzip", "content-length": String(module.length) },
      body: module,
    },
    "places.css": { contentType: "text/css", body: stylesheet },
    "poster.js": { contentType: "image/svg+xml", body: image },
    body: { contentType: "font/woff2", body: font },
    display: { contentType: "font/woff2", body: font },
    "results.js": {
      contentType: "application/json",
      headers: { "cache-control": "public, max-age=3600" },
      body: data,
    },
  }
  const server = createServer((request, response) => {
    if (request.url === "/budget-assets/offsite") {
      response.writeHead(302, { location: `${cdn}/results` }).end()
      return
    }
    const asset = assets[request.url.split("/").at(-1)]
    if (!asset) {
      response.writeHead(404).end()
      return
    }
    response.writeHead(200, { "content-type": asset.contentType, ...asset.headers }).end(asset.body)
  })
  await once(server.listen(0, "127.0.0.1"), "listening")
  try {
    const origin = `http://127.0.0.1:${server.address().port}`
    const url = `${origin}/budget-assets/places.html`
    const navigate = () => page.goto(url)
    const limits = only({ back: false, resources: { scripts: module.length }, navigate })
    const measures = await assertFixturePage(page, limits)
    expect(
      await page.evaluate(
        () =>
          performance
            .getEntriesByType("resource")
            .find((entry) => entry.name.endsWith("/budget-assets/places")).decodedBodySize,
      ),
    ).toBe(Buffer.byteLength(source))

    // Check that the browser exposed the redirected bytes, so origin filtering does real work.
    expect(
      await page.evaluate(
        () =>
          performance.getEntriesByName(location.origin + "/budget-assets/offsite")[0]
            .encodedBodySize,
      ),
    ).toBe(Buffer.byteLength(data))
    expect(measures.resources).toEqual({
      scripts: { bytes: module.length, requests: 1 },
      stylesheets: { bytes: stylesheet.length, requests: 1 },
      images: { bytes: image.length, requests: 1 },
      fonts: { bytes: font.length, requests: 1 },
      // Chromium withholds the MIME type for the extensionless CSS font without a preload.
      other: { bytes: data.length + font.length, requests: 2 },
      crossOriginRequests: 2,
    })
    // Both wrappers must observe the same loopback redirect and classify the same encoded bodies.
    const ruby = spawn(
      "bundle",
      ["exec", "ruby", "-Ilib", "test/browser/page_budget/resource_assertions_run.rb", url],
      { stdio: ["ignore", "pipe", "inherit"] },
    )
    const output = []
    ruby.stdout.setEncoding("utf8").on("data", (part) => output.push(part))
    const [status] = await once(ruby, "close")
    expect(status).toBe(0)
    expect(JSON.parse(output.join(""))).toEqual(measures.resources)
    await expect(
      assertPage(page, { ...limits, resources: { scripts: module.length - 1 } }),
    ).rejects.toThrow(
      `scripts loaded ${module.length} bytes across 1 request, over the budget of ${module.length - 1}: /budget-assets/places (${module.length} bytes)`,
    )
    expect(
      await page.evaluate(
        () =>
          performance.getEntriesByName(location.origin + "/budget-assets/results.js")[0]
            .transferSize,
      ),
    ).toBe(0)
  } finally {
    await context.close()
    await Promise.all(
      [server, foreign].map(
        (host) =>
          new Promise((resolve, reject) =>
            host.close((error) => (error ? reject(error) : resolve())),
          ),
      ),
    )
  }
})

test("a resource budget requires a new document", async ({ page, baseURL }) => {
  await page.goto(baseURL)
  await expect(assertPage(page, { resources: {} })).rejects.toThrow("resources needs navigate")
  await expect(
    assertPage(page, { resources: {}, navigate: () => page.goto("#same-document") }),
  ).rejects.toThrow("The resource budget navigation must load a new document")
})

test("resource budgets refuse a partial Resource Timing buffer", async ({ page }) => {
  await page.route("**/budget-assets/*", (route) => route.fulfill({ body: "" }))
  await page.route("**/budget-assets/buffer.html", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><script>
      window.assets = Promise.all(Array.from({ length: 251 }, (_, index) =>
        fetch("/budget-assets/" + index).then(response => response.text())))
    </script>`,
    }),
  )
  const load = async () => {
    await page.goto("/budget-assets/buffer.html")
    await page.evaluate(() => window.assets)
  }
  const limits = only({ back: false, longTasks: null, resources: {}, navigate: load })
  await expect(assertPage(page, limits)).rejects.toThrow(
    "Chromium's Resource Timing buffer lost 1 entry; increase it",
  )

  await page.addInitScript(() => performance.setResourceTimingBufferSize(300))
  const measures = await assertFixturePage(page, limits)
  expect(measures.resources.other.requests).toBe(251)
})

test("a layout shift fails, naming the elements that moved", async ({ page }) => {
  await visit(page, "components/menu")
  await page.evaluate(
    () =>
      new Promise((done) => {
        const late = document.createElement("div")
        late.style.height = "200px"
        document.querySelector("main").prepend(late)
        requestAnimationFrame(() => requestAnimationFrame(done))
      }),
  )
  await expect(assertPage(page, only({}))).rejects.toThrow(
    /layout shifts while loading scored 0\.\d+, over the budget of 0: <[^>]+>.* moved at [\d,]+ ms \(0\.\d{3}\)/,
  )
})

test("a long task fails, naming the function and its script", { tag: "@page-budget" }, async ({
  page,
}) => {
  await visit(page, "components/menu")
  await withAppModule(page)
  await page.evaluate(() => window.pageProbe.blockSoon())
  await expect(assertPage(page, only({}))).rejects.toThrow(
    /[1-9]\d* tasks? of 50 ms or more while loading, over the budget of 0:[^\n]*?\d+ ms at [\d,]+ ms, in block \(controllers\/page_probe\.js\) \d+ ms/,
  )
})

test("a long task never hides an HTML budget failure", { tag: "@page-budget" }, async ({
  page,
}) => {
  await visit(page, "components/menu")
  await withAppModule(page)
  await page.evaluate(() => window.pageProbe.blockSoon())
  await expect(assertFixturePage(page, only({ htmlBytes: 1 }))).rejects.toThrow(
    /the HTML is .* over the budget of 1[\s\S]*tasks? of 50 ms or more/,
  )
})

test("a slow frame reports its two longest scripts from a read-only list", async ({ page }) => {
  await visit(page, "components/menu")
  await page.evaluate(() => {
    // Chromium exposes PerformanceLongAnimationFrameTiming.scripts as a FrozenArray.
    const task = { startTime: 10, duration: 90 }
    const scripts = Object.freeze([
      { invoker: "setup", duration: 10 },
      { invoker: "render", duration: 50 },
      { invoker: "layout", duration: 30 },
    ])
    window.PerformanceObserver = class {
      observe({ type }) {
        this.type = type
      }
      takeRecords() {
        if (this.type === "longtask") return [task]
        if (this.type === "long-animation-frame") return [{ ...task, scripts }]
        return []
      }
      disconnect() {}
    }
  })
  await expect(assertPage(page, only({ back: false, largestImage: false }))).rejects.toThrow(
    /90 ms at 10 ms, in render \(the page\) 50 ms and layout \(the page\) 30 ms/,
  )
})

test("what keeps Back from a cache fails, naming the listener, the header and the meta tag", async ({
  page,
}) => {
  await visit(page, "components/menu")
  await withAppModule(page)
  await page.evaluate(() => {
    window.pageProbe.listenForUnload()
    const meta = document.createElement("meta")
    meta.name = "turbo-cache-control"
    meta.content = "no-cache"
    document.head.append(meta)
  })
  // The page's own address answers with no-store from now on, as an app's controller might.
  await page.route(page.url(), (route) =>
    route.fulfill({ contentType: "text/html", headers: { "cache-control": "no-store" }, body: "" }),
  )
  await expect(assertPage(page, only({}))).rejects.toThrow(
    new RegExp(
      [
        "Back after a Turbo visit loads the page again, as <meta name='turbo-cache-control' content='no-cache'> keeps it out of Turbo's cache",
        `Back can't use the bfcache: an unload listener, flush \\(controllers/page_probe\\.js:${lineOf("function flush")}\\); the HTML comes with Cache-Control: no-store`,
      ].join("\\n- "),
    ),
  )
})

test("a lazy largest image in the first screen fails", async ({ page }) => {
  await page.route("**/hero.svg", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"/>',
    }),
  )
  await visit(page, "components/menu")
  await page.evaluate(() => {
    const image = document.createElement("img")
    Object.assign(image, { src: "/hero.svg", width: 800, height: 400, alt: "", loading: "lazy" })
    document.querySelector("main").prepend(image)
    return image.decode()
  })
  await expect(assertPage(page, only({ cls: null }))).rejects.toThrow(
    `- the largest image in the first screen, <img src='/hero.svg'>, has loading="lazy" and has no fetchpriority="high"`,
  )
})

test("a page reached by a Turbo visit is refused: it has the first page's timings", async ({
  page,
}) => {
  await visit(page, "components/menu")
  await page.evaluate(() => window.Turbo.visit("/components/button.html"))
  await page.waitForURL("**/components/button.html")
  await expect(assertPage(page)).rejects.toThrow(
    "was reached by a Turbo visit, which keeps the first page's timings: load it in full",
  )
})

// The Ruby variant, on the same pages, in a playwright-ruby-client Chromium of its own.
test("the Capybara variant gives the same answers", { tag: "@page-budget" }, async ({
  baseURL,
}) => {
  test.slow()
  const run = spawnSync(
    "bundle",
    ["exec", "ruby", "-Ilib", "test/browser/page_budget/page_assertions_run.rb"],
    { encoding: "utf8", env: { ...process.env, BASE_URL: baseURL } },
  )
  expect(run.status, `${run.stdout}\n${run.stderr}`).toBe(0)
  expect(run.stdout).toMatch(/\d+ runs, \d+ assertions, 0 failures, 0 errors, 0 skips/)
})
