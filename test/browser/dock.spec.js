import { expect, test, visit } from "./support.js"

test.describe("dock on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test.beforeEach(async ({ page }) => {
    await visit(page, "blocks/mobile_navigation/preview")
  })

  test("The dock sits fixed at the bottom of a phone screen", async ({ page }) => {
    const dock = await page.locator("[data-slot=dock]").evaluate((nav) => {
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
    const actions = page.locator("[data-slot=dock-actions]")
    await page.locator("[data-slot=dock-menu] [data-slot=dock-button]").click()
    await expect(actions).toBeVisible()
    await page.getByRole("menuitem", { name: "Add a note" }).click()
    await expect(actions).toBeHidden()
    await expect(page.locator("[data-blocks-mobile-navigation-target=status]")).toContainText(
      "A new thought added",
    )
  })

  test("The actions open above the button, and a press on the scrim closes them", async ({
    page,
  }) => {
    const actions = page.locator("[data-slot=dock-actions]")
    const button = page.locator("[data-slot=dock-menu] [data-slot=dock-button]")
    await button.click()
    await expect(actions).toBeVisible()
    const [panel, trigger] = await Promise.all([actions.boundingBox(), button.boundingBox()])
    expect(panel.y + panel.height).toBeLessThanOrEqual(trigger.y + 1)
    expect(Math.abs(panel.x + panel.width - (trigger.x + trigger.width))).toBeLessThan(2)
    await page.mouse.click(20, 200)
    await expect(actions).toBeHidden()
    await expect(button).toHaveAttribute("aria-expanded", "false")
  })

  // LAYOUT-2: a control scrolled into view by focus stays clear of the dock.
  test("The page's scroll padding clears the dock", async ({ page }) => {
    const [padding, dock] = await page.evaluate(() => [
      Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom),
      innerHeight - document.querySelector("[data-slot=dock]").getBoundingClientRect().top,
    ])
    expect(padding).toBeGreaterThanOrEqual(dock)
  })
})

// LAYOUT-22: the dock is a phone's bar.
test.describe("dock on a desktop", () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test("The dock and its space leave the layout from sm up", async ({ page }) => {
    await visit(page, "blocks/mobile_navigation/preview")
    await expect(page.locator("[data-slot=dock]")).toBeHidden()
    await expect(page.locator("[data-slot=dock-space]")).toBeHidden()
  })
})
