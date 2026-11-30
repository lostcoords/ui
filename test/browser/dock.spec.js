import { expect, test, visit } from "./support.js"

test.describe("dock on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test.beforeEach(async ({ page }) => {
    await visit(page, "blocks/mobile_navigation/preview")
  })

  test("The dock sits fixed at the bottom of a phone screen", async ({ page }) => {
    const dock = await page.locator("[data-slot=dock] nav").evaluate((nav) => {
      const box = nav.getBoundingClientRect()
      return {
        position: getComputedStyle(nav).position,
        top: box.top,
        bottom: box.bottom,
        screen: innerHeight,
      }
    })
    expect(dock.position).toBe("fixed")
    expect(dock.bottom, JSON.stringify(dock)).toBeLessThanOrEqual(dock.screen)
    expect(dock.top, JSON.stringify(dock)).toBeGreaterThan(dock.screen / 2)
  })

  test("A dock link marks itself current", async ({ page }) => {
    const notes = page.locator('[data-slot=dock] a[href="#notes"]')
    await notes.click()
    await expect(page.locator("#notes")).toHaveJSProperty("hidden", false)
    await expect(notes).toHaveAttribute("aria-current", "page")
  })

  test("A dock action runs and closes the menu", async ({ page }) => {
    await page.locator("[data-slot=dock-menu-trigger]").click()
    await expect(page.locator(".lc-dock__actions[data-open]")).toHaveCount(1)
    await page.getByRole("menuitem", { name: "Add a note" }).click()
    await expect(page.locator(".lc-dock__actions[data-open]")).toHaveCount(0)
    await expect(page.locator("[data-blocks-mobile-navigation-target=status]")).toContainText(
      "A new thought added",
    )
  })
})
