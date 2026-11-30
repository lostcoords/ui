import { expect, test, visit } from "./support.js"

// Automatic activation along a horizontal list, manual along a vertical one.
test.describe("tabs keyboard", () => {
  const horizontal = (page) => page.locator("#example-0 [role=tab]")
  const vertical = (page) => page.locator("#example-1 [role=tab]")

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/tabs")
  })

  test("Arrow Right selects the next horizontal tab", async ({ page }) => {
    await horizontal(page).first().focus()
    await page.keyboard.press("ArrowRight")
    await expect(horizontal(page).nth(1)).toHaveAttribute("aria-selected", "true")
  })

  test("End and Arrow Right wrap to the first tab", async ({ page }) => {
    await horizontal(page).first().focus()
    await page.keyboard.press("End")
    await expect(horizontal(page).last()).toHaveAttribute("aria-selected", "true")
    await page.keyboard.press("ArrowRight")
    await expect(horizontal(page).first()).toHaveAttribute("aria-selected", "true")
  })

  test("Vertical tabs ignore Left and Right", async ({ page }) => {
    await vertical(page).first().focus()
    await page.keyboard.press("ArrowRight")
    await expect(vertical(page).first()).toBeFocused()
    // Had Arrow Right moved focus late, Arrow Down would now land on the third tab.
    await page.keyboard.press("ArrowDown")
    await expect(vertical(page).nth(1)).toBeFocused()
  })

  test("Manual tabs move focus with Arrow Down without selecting", async ({ page }) => {
    await vertical(page).first().focus()
    await page.keyboard.press("ArrowDown")
    await expect(vertical(page).nth(1)).toBeFocused()
    await expect(vertical(page).nth(1)).toHaveAttribute("tabindex", "0")
    await expect(vertical(page).first()).toHaveAttribute("aria-selected", "true")
  })

  test("Enter selects the focused manual tab and shows its panel", async ({ page }) => {
    await vertical(page).first().focus()
    await page.keyboard.press("ArrowDown")
    await expect(vertical(page).nth(1)).toBeFocused()
    await page.keyboard.press("Enter")
    await expect(vertical(page).nth(1)).toHaveAttribute("aria-selected", "true")
    await expect(page.locator("#example-1 [role=tabpanel]:visible")).toContainText(
      "Email me about mentions",
    )
  })
})
