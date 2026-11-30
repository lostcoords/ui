import { expect, ready, test, visit } from "../../browser/support.js"

test.describe("the stored palette", () => {
  test.use({ viewport: { width: 390, height: 900 } })

  const html = (page) => page.locator("html")
  const chooseRose = async (page) => {
    await visit(page)
    await page.locator("#palette-picker-trigger").click()
    await page.getByText("Rose & garnet", { exact: true }).click()
    await expect(html(page)).toHaveAttribute("data-palette", "rose")
    await page.keyboard.press("Escape")
    await page.reload()
  }

  test("Palette survives reload", async ({ page }) => {
    await chooseRose(page)
    await expect(html(page)).toHaveAttribute("data-palette", "rose")
  })

  test("Palette uses persistent host-local state", async ({ page }) => {
    await chooseRose(page)
    expect(await page.evaluate(() => localStorage.getItem("lostcoords-ui:palette"))).toBe("rose")
  })

  test("Keyboard palette opening focuses the current choice", async ({ page }) => {
    await chooseRose(page)
    await ready(page)
    await page.locator("#palette-picker-trigger").focus()
    await page.keyboard.press("Enter")
    await expect.poll(() => page.evaluate(() => document.activeElement?.value)).toBe("rose")
  })
})
