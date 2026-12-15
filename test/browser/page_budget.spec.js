// The page budgets an app holds its own pages to (lib/lostcoords/ui/test/page_budget.mjs, and
// page_assertions.rb for Capybara), on the docs pages: a page within its budgets passes, and each
// measure over its budget fails with what caused it.
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { assertPage } from "../../lib/lostcoords/ui/test/page_budget.mjs"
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
  const measures = await assertPage(page, { htmlBytes: 400_000, elements: 4_000, controllers: 40 })
  expect(measures).toMatchObject({ cls: 0, longTasks: 0, largestImage: null })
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
