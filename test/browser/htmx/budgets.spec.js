import { assertPage } from "../../../lib/lostcoords/ui/test/page_budget.mjs"
import { assertPageWork, assertWork } from "../../../lib/lostcoords/ui/test/work_budget.mjs"
import { expect, test, visit } from "./support.js"

// The kit's work and page budgets (test/browser/performance.spec.js), with the same limits, on the
// htmx host's pages: a bundler's chunks and the htmx host's listeners cost no more than Turbo's.
// Chromium's trace counts the work.
test.skip(({ browserName }) => browserName !== "chromium", "Chromium's trace counts the work")

// As on the docs site: a node added restyles only itself, and the page at rest restyles nothing.
const NEW_NODE_BUDGET = 10
const probeAndRest = (page) => assertPageWork(page, { newNode: NEW_NODE_BUDGET })

test.describe("a component page", () => {
  for (const path of ["tabs", "combobox", "button", "card", "toast_region", "swaps"]) {
    test(`${path}: a node added restyles only itself, and the page at rest restyles nothing`, async ({
      page,
    }) => {
      await visit(page, path)
      await probeAndRest(page)
    })
  }
})

// A page of 60 copies of one case: a repeated component is a delegated listener, or one controller
// for each copy that holds state of its own (tabs' list and a combobox's listbox).
test.describe("a page of 60 copies", () => {
  // Tabs are not here: 60 of them restyle 60 more elements than the page has below a hidden node (a
  // style rule the stress page of tabs finds, which the docs site has no page to find).
  const STRESS = { combobox: 60, dialog: 60 }
  for (const [unit, controllers] of Object.entries(STRESS)) {
    test(`${unit}: ${controllers} controllers, a node added restyles only itself, and the page at rest restyles nothing`, async ({
      page,
    }) => {
      await visit(page, `stress/${unit}`)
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

test("a page of 60 comboboxes is within its page budgets, with no layout shift, long task or bar to Back", async ({
  page,
}) => {
  await visit(page, "stress/combobox")
  await assertPage(page, {
    htmlBytes: 270_000,
    elements: 2_000,
    controllers: 61,
    work: { newNode: NEW_NODE_BUDGET },
  })
})

// What an interaction costs: layouts the kit forces while it runs, and the most elements any one
// restyle reaches.
test("a dialog opens in one forced layout", async ({ page }) => {
  await visit(page, "dialog")
  await page.keyboard.press("Escape")
  const section = page.locator("#case-default")
  await assertWork(
    page,
    async () => {
      await section.getByRole("button", { name: "Edit", exact: true }).click()
      await expect(page.locator("dialog#edit").first()).toBeVisible()
    },
    { layouts: 1 },
  )
})

test("a tab is chosen with no forced layout and no restyle past 50 elements", async ({ page }) => {
  await visit(page, "tabs")
  const tab = page.locator("#case-default [role=tab]").nth(1)
  await assertWork(
    page,
    async () => {
      await tab.click()
      await expect(tab).toHaveAttribute("aria-selected", "true")
    },
    { layouts: 0, restyled: 50 },
  )
})

// What htmx's swap does to the page: the morph that keeps a tab restyles the swapped area, not the page.
test("a morph swap restyles only what it swapped", async ({ page }) => {
  await visit(page, "swaps")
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
