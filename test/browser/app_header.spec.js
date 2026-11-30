import { expect, settled, test, visit } from "./support.js"

test.describe("the app header behind a phone sheet", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test("the scrolled header keeps its glass while the page is locked behind the sheet", async ({
    page,
  }) => {
    await visit(page, "components/dialog")
    const sheet = page.locator('dialog[data-lc-sheet-detents-value="medium large"]')
    const host = page.locator("[data-controller~='lc-dialog']").filter({ has: sheet })
    // The host takes no box, so its trigger is what scrolls into view.
    await host
      .locator("> button")
      .first()
      .evaluate((element) => element.scrollIntoView())
    expect(await page.evaluate(() => window.scrollY), "the page is scrolled").toBeGreaterThan(0)
    await host.locator("> button").first().click()
    await expect.poll(() => sheet.evaluate((dialog) => dialog.open)).toBe(true)
    await expect
      .poll(() => page.evaluate(() => document.documentElement.hasAttribute("data-lc-scroll-lock")))
      .toBe(true)
    await settled(page)
    await expect(page.locator("body > header [data-slot=app-header-glass]")).toHaveCSS(
      "opacity",
      "1",
    )
  })
})

// LAYOUT-10: the glass shows only once the page has scrolled, and a refresh keeps it.
test.describe("the app header's glass", () => {
  test("is clear at the top of the page and shows after a scroll, through a morph", async ({
    page,
  }) => {
    await visit(page, "components/button")
    const glass = page.locator("body > header [data-slot=app-header-glass]")
    await expect(glass).toHaveCSS("opacity", "0")
    await page.evaluate(() => window.scrollTo(0, 400))
    await expect(page.locator("body > header")).toHaveAttribute("data-scrolled", "")
    await expect(glass).toHaveCSS("opacity", "1")
    const kept = await page.locator("body > header").evaluate((header) => {
      const event = new CustomEvent("turbo:before-morph-attribute", {
        bubbles: true,
        cancelable: true,
        detail: { attributeName: "data-scrolled", mutationType: "removed" },
      })
      header.dispatchEvent(event)
      return event.defaultPrevented
    })
    expect(kept).toBe(true)
  })

  // LAYOUT-2: an anchor lands below the header.
  test("the page's scroll padding clears the header", async ({ page }) => {
    await visit(page, "components/button")
    const [padding, bar] = await page.evaluate(() => [
      Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
      document.querySelector("body > header [data-slot=app-header-bar]").getBoundingClientRect()
        .bottom,
    ])
    expect(padding).toBeGreaterThanOrEqual(bar)
  })
})
