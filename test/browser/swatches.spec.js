import { expect, test, visit } from "./support.js"

// lc_swatches: native radios in a group, so the browser's own arrow-key walk is what a person gets.
test.describe("swatches", () => {
  const NAMES = ["Navy", "Olive", "Brick", "Plum", "Teal", "Sand"]

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/swatches")
  })

  const group = (page) => page.getByRole("radiogroup", { name: "Label colour" })
  const radio = (page, name) => group(page).getByRole("radio", { name })

  test("the arrow keys walk the colours in both directions, choose each and wrap at the ends", async ({
    page,
  }) => {
    await expect(group(page).getByRole("radio")).toHaveCount(NAMES.length)
    await expect(radio(page, "Olive")).toBeChecked()
    await radio(page, "Olive").focus()

    for (const [key, name] of [
      ["ArrowRight", "Brick"],
      ["ArrowDown", "Plum"],
      ["ArrowLeft", "Brick"],
      ["ArrowUp", "Olive"],
      ["ArrowUp", "Navy"],
    ]) {
      await page.keyboard.press(key)
      await expect(radio(page, name)).toBeChecked()
      await expect(radio(page, name)).toBeFocused()
    }

    // Past either end it wraps round.
    await page.keyboard.press("ArrowLeft")
    await expect(radio(page, "Sand")).toBeChecked()
    await page.keyboard.press("ArrowRight")
    await expect(radio(page, "Navy")).toBeChecked()
  })

  test("Tab enters the group at the chosen colour and leaves it in one press", async ({ page }) => {
    await radio(page, "Olive").focus()
    await page.keyboard.press("ArrowRight")
    await expect(radio(page, "Brick")).toBeChecked()

    // Away from the group and back: focus lands on the chosen colour, not the first.
    await page.keyboard.press("Tab")
    expect(await group(page).evaluate((node) => node.contains(document.activeElement))).toBe(false)
    await page.keyboard.press("Shift+Tab")
    await expect(radio(page, "Brick")).toBeFocused()
  })
})
