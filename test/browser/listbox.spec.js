import { expect, test, visit } from "./support.js"

// helpers/listbox folds a query with NFKC before it matches, so full-width Latin and half-width kana
// find what their usual forms find, in every searchable list. wariwari's currency picker, a
// CatalogPicker too, has the same check for ＵＳＤ.
test.describe("a full-width query", () => {
  test("lc_search filters its rows by ＵＳＤ and ｾﾝ", async ({ page }) => {
    await visit(page, "components/search")
    const dialog = page.getByRole("dialog", { name: "Search the workspace", exact: true })
    await page
      .locator(
        "[data-slot=search]:has(dialog[aria-label='Search the workspace']) [data-slot=search-trigger]",
      )
      .click()
    await dialog
      .locator("[data-slot=search-group]")
      .first()
      .evaluate((group) => {
        for (const [text, href] of [
          ["USD · US dollar", "#usd"],
          ["センター", "#center"],
        ]) {
          const row = group.querySelector("[data-slot=search-result]").cloneNode(true)
          row.href = href
          row.textContent = text
          row.removeAttribute("data-lc-search-keywords")
          group.append(row)
        }
      })
    const rows = dialog.locator("[data-slot=search-result]:visible")
    await dialog.getByRole("searchbox").fill("ＵＳＤ")
    await expect(rows).toHaveText(["USD · US dollar"])
    await dialog.getByRole("searchbox").fill("ｾﾝ")
    await expect(rows).toHaveText(["センター"])
  })

  test("the emoji picker finds ＤＯＬＬＡＲ and ｾﾝ", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await visit(page, "components/emoji")
    await page.locator("[data-slot=emoji-picker-trigger]").first().click()
    const panel = page.locator("dialog.lc-picker-panel[open]")
    const results = panel.locator("[data-lc-emoji-picker-target=resultsGrid] button[data-emoji]")
    await panel.getByRole("searchbox").fill("ＤＯＬＬＡＲ")
    await expect(results.first()).toHaveAttribute("data-emoji", "💵")
    await panel.getByRole("searchbox").fill("ｾﾝ")
    await expect(results.filter({ hasText: "🔌" })).toHaveCount(1)
    await expect(panel.getByRole("status")).toHaveText(/found/)
  })
})
