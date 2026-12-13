// The work budgets an app holds its own pages to (lib/lostcoords/ui/test/work_budget.mjs, and
// work_assertions.rb for Capybara), on the docs pages with a module of the app's own added: each
// check passes a page within its budget, and a page over it fails with what made the work due and
// whose script did it, the app's or the kit's.
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { assertPageWork, assertWork } from "../../lib/lostcoords/ui/test/work_budget.mjs"
import { expect, settled, test, visit } from "./support.js"

test.skip(({ browserName }) => browserName !== "chromium", "Chromium's trace counts the work")

const APP_MODULE = new URL("./work_budget/app_module.js", import.meta.url)
const source = readFileSync(APP_MODULE, "utf8")
const lineOf = (text) => source.split("\n").findIndex((line) => line.includes(text)) + 1
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const at = (name, text) => escapeRegExp(`${name} (controllers/work_probe.js:${lineOf(text)})`)

// The page loads the module from where Propshaft would serve an app's controller.
async function withAppModule(page) {
  await page.route("**/assets/controllers/work_probe.js", (route) =>
    route.fulfill({ contentType: "text/javascript", body: source }),
  )
  await page.addScriptTag({
    type: "module",
    content: `import * as probe from "/assets/controllers/work_probe.js"; window.workProbe = probe`,
  })
  await page.waitForFunction(() => window.workProbe)
}

test("a docs page within its budgets passes", async ({ page }) => {
  await visit(page, "components/menu")
  await assertPageWork(page)
})

test("a page whose script restyles it in every frame fails, naming the script and its write", async ({
  page,
}) => {
  await visit(page, "components/menu")
  await withAppModule(page)
  await page.evaluate(() => window.workProbe.tick())
  await expect(assertPageWork(page)).rejects.toThrow(
    new RegExp(
      `the page at rest restyled in \\d+ of 30 frames, over the budget of 5, up to \\d+ elements at once: <body[^>]*>: Inline CSS style declaration was mutated, by the app's ${at("tick", "setProperty")}`,
    ),
  )
})

test("an app's rule that restyles past an added node fails, naming the :has() it matched", async ({
  page,
}) => {
  await visit(page, "components/menu")
  await page.addStyleTag({ content: "main:has(> .probe-item) { --probe: 1; }" })
  await expect(assertPageWork(page)).rejects.toThrow(
    /a list item with classes in main restyled \d+ elements, over the budget of 10: <main id='main'>.*: Affected by :has\(\)/,
  )
})

// wariwari #36: a Lottie or a canvas loop is animation the page's own CSS can't name.
test("a script's animation fails the page at rest, and passes where animating: names it", async ({
  page,
}) => {
  await visit(page, "components/menu")
  await withAppModule(page)
  await page.evaluate(() => window.workProbe.lottie())
  await expect(assertPageWork(page)).rejects.toThrow(
    /the page at rest restyled in \d+ of 30 frames, over the budget of 5, up to \d+ elements at once/,
  )
  await assertPageWork(page, { animating: "#lottie" })
  await expect(assertPageWork(page, { animating: "#other" })).rejects.toThrow(
    /over the budget of 5/,
  )
})

test("a restyle by an animating script counts past the budget only beyond what animates", async ({
  page,
}) => {
  await visit(page, "components/menu")
  await withAppModule(page)
  await page.evaluate(() => window.workProbe.lottie())
  // The window the work is measured over: six frames of the loop running, waited for frame by
  // frame rather than by the clock.
  const rest = () =>
    page.evaluate(
      () =>
        new Promise((done) => {
          let left = 6
          const tick = () => (--left ? requestAnimationFrame(tick) : done())
          requestAnimationFrame(tick)
        }),
    )
  await expect(assertWork(page, rest, { restyled: 10 })).rejects.toThrow(
    /the largest restyle reached \d+ elements, over the budget of 10, in a frame/,
  )
  await assertWork(page, rest, { restyled: 10, animating: "#lottie" })
})

// wariwari #35: the probe that hides and shows main's first element restyles all of that element;
// only what it reaches past it counts.
const prependLarge = (page) =>
  page.evaluate(() => {
    const large = document.createElement("section")
    large.innerHTML = "<p>Probe</p>".repeat(60)
    document.querySelector("main").prepend(large)
  })

test("a large first element in main, hidden and shown, is within the budget", async ({ page }) => {
  await visit(page, "components/menu")
  await prependLarge(page)
  await assertPageWork(page)
})

test("an app's rule that restyles past an element hidden and shown fails", async ({ page }) => {
  await visit(page, "components/menu")
  await prependLarge(page)
  await page.addStyleTag({ content: "main:has(> [hidden]) { --probe: 1; }" })
  await expect(assertPageWork(page)).rejects.toThrow(
    /an element in main hidden and shown restyled \d+ elements past its own \d+, over the budget of 10: <main id='main'>.*: Affected by :has\(\)/,
  )
})

test("a layout the app forces fails, naming its read and the write before it", async ({ page }) => {
  await visit(page, "components/menu")
  await withAppModule(page)
  await page.evaluate(() => {
    const button = document.createElement("button")
    button.id = "work-probe"
    button.textContent = "Probe"
    document.querySelector("main").prepend(button)
  })
  await settled(page)
  await expect(assertWork(page, () => page.click("#work-probe"))).rejects.toThrow(
    new RegExp(
      `forced 1 layout, over the budget of 0:\\n  - the app's ${at("measure", "offsetHeight")} read the layout after <main id='main'>: Inline CSS style declaration was mutated, by the app's ${at("measure", "paddingTop")}`,
    ),
  )
})

test("a layout the kit forces is the kit's, within a budget that allows it", async ({ page }) => {
  const openMenu = async () => {
    await visit(page, "components/menu")
    const trigger = page.getByRole("button", { name: "Project actions", exact: true })
    await trigger.hover()
    await settled(page)
    return async () => {
      await trigger.click()
      await expect(page.getByRole("menu")).toBeVisible()
      await settled(page)
    }
  }
  const work = await assertWork(page, await openMenu(), { layouts: 1, restyled: 50 })
  expect(work.layouts.filter((entry) => entry.forced && entry.app)).toEqual([])

  await expect(assertWork(page, await openMenu())).rejects.toThrow(
    /forced 1 layout, over the budget of 0:\n {2}- the kit's \w+ \(helpers\/\w+\.js:\d+\) read the layout/,
  )
})

test("a click on a nav list's link reads no layout: the indicator is at the link at once", async ({
  page,
}) => {
  await visit(page, "components/nav_list")
  const link = page.locator(
    'main nav.lc-nav-list--horizontal.lc-nav-list--fill:not(.lc-nav-list--dock) a[href="#activity"]',
  )
  await settled(page)
  await assertWork(
    page,
    async () => {
      await link.click()
      await expect(link).toHaveAttribute("aria-current", "page")
      await settled(page)
    },
    { restyled: 100 },
  )
})

test("a click on a sliding nav list's link forces one layout, for the boxes the slide starts from", async ({
  page,
}) => {
  await visit(page, "components/nav_list")
  const link = page.locator('main nav.lc-nav-list--slide a[href="#files"]')
  await settled(page)
  await assertWork(
    page,
    async () => {
      await link.click()
      await expect(link).toHaveAttribute("aria-current", "page")
      await settled(page)
    },
    { layouts: 1, restyled: 100 },
  )
})

// The Ruby variant, on the same pages, in a playwright-ruby-client Chromium of its own.
test("the Capybara variant gives the same answers", async ({ baseURL }) => {
  test.slow()
  const run = spawnSync(
    "bundle",
    ["exec", "ruby", "-Ilib", "test/browser/work_budget/work_assertions_run.rb"],
    { encoding: "utf8", env: { ...process.env, BASE_URL: baseURL } },
  )
  expect(run.status, `${run.stdout}\n${run.stderr}`).toBe(0)
  expect(run.stdout).toMatch(/\d+ runs, \d+ assertions, 0 failures, 0 errors, 0 skips/)
})
