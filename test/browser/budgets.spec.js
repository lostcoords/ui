import { test as base, expect } from "@playwright/test"
import { assertPage } from "../../lib/lostcoords/ui/test/page_budget.mjs"
import { assertPageWork, assertWork } from "../../lib/lostcoords/ui/test/work_budget.mjs"

// The kit's page and swap budgets (what a page costs at rest, with sixty copies of a component, and when a swap
// brings new content), on the pages built from the cases under both hosts: the Turbo site in Chromium, the htmx site
// in the htmx project. A bundler's chunks and the htmx host's listeners cost no more than Turbo's. The work budgets
// of the interactions (test/browser/performance.spec.js) run once, on Turbo.
const test = base.extend({
  host: ["turbo", { option: true }],
  site: ["", { option: true }],
})
test.skip(({ browserName }) => browserName !== "chromium", "Chromium's trace counts the work")

// As on the docs site: a node added restyles only itself, and the page at rest restyles nothing.
const NEW_NODE_BUDGET = 10

async function visit(page, site, path) {
  await page.goto(`${site}/${path}.html`)
  await page.waitForFunction(() => {
    const application = window.Stimulus
    if (!application) return false
    return [...document.querySelectorAll("[data-controller]")].every((element) =>
      element.dataset.controller
        .split(/\s+/)
        .filter(Boolean)
        .every((name) => application.getControllerForElementAndIdentifier(element, name)),
    )
  })
  await page.evaluate(() => import("lostcoords/ui").then((ui) => ui.started()))
}

const probeAndRest = (page) => assertPageWork(page, { newNode: NEW_NODE_BUDGET })

test.describe("a component page", () => {
  for (const path of ["tabs", "combobox", "button", "card", "toast_region"]) {
    test(`${path}: a node added restyles only itself, and the page at rest restyles nothing`, async ({
      page,
      site,
    }) => {
      await visit(page, site, path)
      await probeAndRest(page)
    })
  }
})

// A page of 60 copies of one case: a repeated component is a delegated listener, or one controller for each copy that
// holds state of its own (tabs' list and a combobox's listbox).
test.describe("a page of 60 copies", () => {
  const STRESS = { tabs: 60, combobox: 60, dialog: 60 }
  for (const [unit, controllers] of Object.entries(STRESS)) {
    test(`${unit}: ${controllers} controllers, a node added restyles only itself, and the page at rest restyles nothing`, async ({
      page,
      site,
    }) => {
      await visit(page, site, `stress/${unit}`)
      expect(
        await page.evaluate(
          () =>
            window.Stimulus.controllers.filter((controller) =>
              document.getElementById("stress").contains(controller.element),
            ).length,
        ),
      ).toBe(controllers)
      await probeAndRest(page)
    })
  }
})

test("a page of 60 comboboxes is within its page budgets, with no layout shift, long task or bar to Back", {
  tag: "@page-budget",
}, async ({ page, site }) => {
  await visit(page, site, "stress/combobox")
  await assertPage(page, {
    htmlBytes: 270_000,
    elements: 2_000,
    controllers: 61,
    work: { newNode: NEW_NODE_BUDGET },
  })
})

// What a swap does to the page: the one that keeps the tabs restyles the swapped area, not the page. htmx morphs the
// area, Turbo loads the frame; the page is each host's own, the budget is the same.
test("a swap restyles only what it swapped", async ({ page, host, site }) => {
  await visit(page, site, host === "htmx" ? "swaps" : "swaps-frame")
  await assertWork(
    page,
    async () => {
      await page.locator("#morph").click()
      await expect(page.locator("#morph-area [role=tabpanel]").first()).toHaveText(
        "Pay every month, updated",
      )
    },
    { layouts: 1, restyled: 50 },
  )
})
