import { expect, test, visit } from "./support.js"

// A phone keeps :hover on the element a tap lands on until another one is tapped. A hover look
// that isn't behind (hover: hover) would stay on after the tap: the button lifted and filled
// darker until the reader tapped elsewhere. Playwright's touch context is a coarse pointer with no
// hover, which is what the media query reads, so a tap here must leave nothing of the hover look.
test.describe("a hover look on a touch screen", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

  test("the device reports no hover", async ({ page }) => {
    await visit(page, "components/button")
    expect(await page.evaluate(() => matchMedia("(hover: hover)").matches)).toBe(false)
  })

  test("a tapped button is back at rest, not lifted and not filled darker", async ({ page }) => {
    await visit(page, "components/button")
    const button = page.locator("button.lc-button--primary:enabled:not([aria-haspopup])").first()
    await button.scrollIntoViewIfNeeded()
    const rest = await button.evaluate((node) => {
      const style = getComputedStyle(node)
      return { translate: style.translate, background: style.backgroundColor }
    })
    await button.tap()
    expect(rest.translate).toBe("none")
    await expect(button).toHaveCSS("translate", "none")
    await expect(button).toHaveCSS("background-color", rest.background)
  })
})
