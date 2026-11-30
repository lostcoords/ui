import { expect, settled, test, visit } from "./support.js"

test.describe("the app header behind a phone sheet", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test("the scrolled header keeps its glass while the scroll lock pins the page", async ({
    page,
  }) => {
    await visit(page, "components/dialog")
    const sheet = page.locator('dialog[data-lc-sheet-detents-value="medium large"]')
    const host = page.locator("[data-controller~='lc-dialog']").filter({ has: sheet })
    await host.evaluate((element) => element.scrollIntoView())
    expect(await page.evaluate(() => window.scrollY), "the page is scrolled").toBeGreaterThan(0)
    await host.locator("> button").first().click()
    await expect.poll(() => sheet.evaluate((dialog) => dialog.open)).toBe(true)
    await expect.poll(() => page.evaluate(() => document.body.dataset.modalScrollLock)).toBe("true")
    await settled(page)
    await expect(page.locator("body > header .lc-app-header__glass")).toHaveCSS("opacity", "1")
  })
})
