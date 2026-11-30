import { expect, test, visit } from "./support.js"

test.describe("the round icon badge", () => {
  test("Icon badge includes the round presentation formerly called Medallion", async ({ page }) => {
    await visit(page, "components/icon_badge")
    const { radius, width } = await page
      .locator("#example-1 .lc-icon-badge")
      .first()
      .evaluate((icon) => ({
        radius: Number.parseFloat(getComputedStyle(icon).borderRadius),
        width: icon.offsetWidth,
      }))
    expect(radius).toBeGreaterThanOrEqual(width / 2)
  })
})
