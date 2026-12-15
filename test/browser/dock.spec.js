import { expect, setMotion, test, visit } from "./support.js"

test.describe("dock on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test.beforeEach(async ({ page }) => {
    await visit(page, "fixtures/shell")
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

  for (const mode of ["system", "device", "reduced", "none"]) {
    test(`dock actions stagger only with full motion (${mode}) @LCUI-165-dock-${mode}`, async ({
      page,
    }) => {
      await setMotion(page, mode)
      const button = page.locator("[data-slot=dock-menu] [data-slot=dock-button]")
      await button.click()
      const actions = page.locator("[data-slot=dock-action]")
      const delays = await actions.evaluateAll((items) =>
        items.map((item) => parseFloat(getComputedStyle(item).transitionDelay)),
      )
      expect(delays).toEqual([0, mode === "system" ? 0.04 : 0])
      if (mode !== "system")
        await expect(actions.last()).toHaveCSS("transition-property", "opacity")
      await page.keyboard.press("Escape")
      await expect(button).toHaveAttribute("aria-expanded", "false")
    })
  }

  test("A dock action runs and closes the menu", async ({ page }) => {
    const actions = page.locator("[data-slot=dock-actions]")
    await page.locator("[data-slot=dock-menu] [data-slot=dock-button]").click()
    await expect(actions).toBeVisible()
    await page.getByRole("menuitem", { name: "Add a note" }).click()
    await expect(actions).toBeHidden()
    await expect(page.locator("[data-fixture-navigation-target=status]")).toContainText(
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

  test("The dock leaves the layout from sm up, and the page keeps no room for it", async ({
    page,
  }) => {
    await visit(page, "fixtures/shell")
    await expect(page.locator("[data-slot=dock]")).toBeHidden()
    expect(await page.evaluate(() => getComputedStyle(document.body).paddingBottom)).toBe("0px")
  })

  test("A nav list docked below sm is a row of tabs where it is rendered", async ({ page }) => {
    await visit(page, "fixtures/tabs")
    const nav = page.getByRole("navigation", { name: "Project" })
    expect(await nav.evaluate((element) => getComputedStyle(element).position)).not.toBe("fixed")
    await expect(nav.locator("[data-slot=nav-list-glass]")).toBeHidden()
    expect(await page.evaluate(() => getComputedStyle(document.body).paddingBottom)).toBe("0px")
  })
})

// A nav list with dock: is the phone's dock wherever the page renders it.
test.describe("docked nav list on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test.beforeEach(async ({ page }) => {
    await visit(page, "fixtures/tabs")
  })

  test("It sits fixed at the bottom, leaves room for the create button and keeps the page's end clear", async ({
    page,
  }) => {
    const nav = page.getByRole("navigation", { name: "Project" })
    const button = page.locator("[data-slot=dock-menu] [data-slot=dock-button]")
    await expect(nav.locator("[data-slot=nav-list-glass]")).toBeVisible()
    const [box, trigger, padding] = await Promise.all([
      nav.boundingBox(),
      button.boundingBox(),
      page.evaluate(() => Number.parseFloat(getComputedStyle(document.body).paddingBottom)),
    ])
    expect(await nav.evaluate((element) => getComputedStyle(element).position)).toBe("fixed")
    expect(box.y).toBeGreaterThan(844 / 2)
    expect(box.y + box.height).toBeLessThanOrEqual(844)
    expect(box.x + box.width).toBeLessThanOrEqual(trigger.x)
    expect(padding).toBeGreaterThanOrEqual(844 - box.y)
  })

  test("It hides while the keyboard is open, and the page gives back its room", async ({
    page,
  }) => {
    const errors = []
    page.on("pageerror", (error) => errors.push(error.message))
    const nav = page.getByRole("navigation", { name: "Project" })
    // No test browser has an on-screen keyboard: the visible part reports one, as a phone's does
    // (sheet_keyboard.spec.js does the same for the sheets).
    const keyboard = (covered) =>
      page.evaluate((covered) => {
        const viewport = window.visualViewport
        const height = window.innerHeight - covered
        Object.defineProperty(viewport, "height", { get: () => height, configurable: true })
        viewport.dispatchEvent(new Event("resize"))
      }, covered)
    await keyboard(340)
    await expect(nav).toBeHidden()
    expect(await page.evaluate(() => getComputedStyle(document.body).paddingBottom)).toBe("0px")
    await keyboard(0)
    await expect(nav).toBeVisible()
    await page.setViewportSize({ width: 400, height: 844 })
    expect(errors).toEqual([])
  })
})
