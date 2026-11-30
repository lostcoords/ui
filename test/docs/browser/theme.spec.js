import { expect, ready, test, visit } from "../../browser/support.js"

test.describe("the theme button", () => {
  test.use({ viewport: { width: 390, height: 900 } })

  const isDark = (page) => page.evaluate(() => document.documentElement.dataset.theme === "dark")
  const toggle = async (page) => {
    await visit(page)
    const wasDark = await isDark(page)
    await page.getByRole("button", { name: /Switch to (light|dark) theme/ }).click()
    return wasDark
  }

  test("The theme button changes the whole page", async ({ page }) => {
    const wasDark = await toggle(page)
    await expect.poll(() => isDark(page)).toBe(!wasDark)
  })

  test("Theme survives reload", async ({ page }) => {
    const wasDark = await toggle(page)
    await expect.poll(() => isDark(page)).toBe(!wasDark)
    await page.reload()
    await ready(page)
    expect(await isDark(page)).toBe(!wasDark)
  })
})

test.describe("theme reference", () => {
  const colors = (page) => page.locator("#theme-color-table [data-token]")
  const reference = async (page) => {
    await visit(page, "components/foundations")
    await expect(page.locator("#theme-color-table [data-token-value]").first()).toHaveText(/\S/)
  }

  test("The everyday reference contains the twenty shadcn color roles", async ({ page }) => {
    await reference(page)
    await expect(colors(page)).toHaveCount(20)
  })

  test("Typography, spacing and appearance remain visible without a dropdown", async ({ page }) => {
    await reference(page)
    expect(
      await page.locator("#style-settings").evaluate((element) => !element.closest("details")),
    ).toBe(true)
  })

  test("The everyday reference omits palette names and Tailwind aliases", async ({ page }) => {
    await reference(page)
    const names = await colors(page).evaluateAll((rows) => rows.map((row) => row.dataset.token))
    expect(
      names.filter((name) => /color-|sky|leaf|berry|gold|paper|ink/.test(name)),
      names.join(),
    ).toEqual([])
  })

  test("Style settings filter by purpose", async ({ page }) => {
    await reference(page)
    await page.locator("#foundation-token-filter").fill("shadow")
    await expect(
      page.locator("#foundation-token-table [data-showcase-target~='filterableToken']:visible"),
    ).toHaveCount(3)
  })

  test("Filtering style settings leaves everyday colors visible", async ({ page }) => {
    await reference(page)
    await page.locator("#foundation-token-filter").fill("shadow")
    await expect(
      page.locator("#foundation-token-table [data-showcase-target~='filterableToken']:visible"),
    ).toHaveCount(3)
    await expect(page.locator("#theme-color-table [data-token]:visible")).toHaveCount(20)
  })

  for (const width of [1440, 390, 320]) {
    for (const mode of ["light", "dark"]) {
      test(`${width}px ${mode}: the homepage renders and fits the viewport`, async ({ page }) => {
        await page.setViewportSize({ width, height: 1000 })
        await visit(page)
        await page.evaluate((mode) => {
          document.documentElement.dataset.theme = mode
        }, mode)
        const widths = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
        expect(widths[0], JSON.stringify(widths)).toBeLessThanOrEqual(widths[1])
        await expect(page.locator("#main")).toContainText("Invite a teammate")
        await expect(page.locator("body")).not.toContainText("Invalid tone")
      })
    }
  }
})
