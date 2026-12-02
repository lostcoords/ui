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

test("A plain badge is as tall as its glyph, not the tile it replaces", async ({ page }) => {
  await visit(page, "components/icon_badge")
  const badge = await page.evaluate(() => {
    const element = Object.assign(document.createElement("span"), {
      className: "lc-icon-badge lc-icon-badge--plain",
      textContent: "🍜",
    })
    element.style.setProperty("--lc-icon-badge-size", "28px")
    document.body.append(element)
    return {
      height: element.offsetHeight,
      font: Number.parseFloat(getComputedStyle(element).fontSize),
    }
  })
  expect(badge.height).toBeLessThan(28)
  expect(Math.abs(badge.height - badge.font)).toBeLessThanOrEqual(1)
})
