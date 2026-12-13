import { expect, test, visit } from "./support.js"

// The pickers and search on the pages built from their cases: the htmx host loads each lazy
// controller on first use, as it does under Turbo.

// The pages repeat a component's cases, so the search of a case with an id of its own is the one that closes.
test.describe("search", () => {
  test("its trigger opens the dialog and typing filters the rows", async ({ page }) => {
    await visit(page, "search")
    const section = page.locator("#case-with-results")
    await section.getByRole("button", { name: "Find" }).click()
    const dialog = section.getByRole("dialog", { name: "Search the site" })
    await expect(dialog).toBeVisible()
    await dialog.getByRole("searchbox").fill("pric")
    await expect(dialog.getByRole("link", { name: "Pricing" })).toBeVisible()
    await expect(dialog.getByRole("link", { name: "Home" })).toBeHidden()
  })

  test("Escape closes it", async ({ page }) => {
    await visit(page, "search")
    const section = page.locator("#case-variant-plain")
    await section.getByRole("button", { name: "Search" }).click()
    const dialog = section.getByRole("dialog", { name: "Search" })
    await expect(dialog).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
  })
})

test.describe("emoji picker", () => {
  test("its trigger opens the panel with the catalog, and choosing an emoji fills the field", async ({
    page,
  }) => {
    await visit(page, "emoji_picker")
    const section = page.locator("#case-default")
    await section.getByRole("button", { name: "Icon" }).click()
    const panel = section.getByRole("dialog", { name: "Icon" })
    await expect(panel).toBeVisible()
    await panel.getByRole("option", { name: "party popper" }).click()
    await expect(section.locator("[data-slot=emoji-picker-custom]")).toHaveValue("🎉")
    await expect(section.locator("[data-slot=picker-panel-trigger]")).toHaveText("🎉")
  })
})

test.describe("combobox", () => {
  test("a combobox inside a field is named by the field's label", async ({ page }) => {
    await visit(page, "field")
    const field = page.locator("#case-with-combobox")
    await expect(
      field.getByRole("combobox", { name: "City" }).and(page.locator("input")),
    ).toBeVisible()
  })
})
