import { expect, settled, test, visit } from "./support.js"

// Panels over a phone's on-screen keyboard. The keyboard is laid over the page and says so only
// through visualViewport, and no test browser has one: here the visible part is made to report what
// a phone's does (as sheet_keyboard.spec.js does, with the Simulator's numbers). That a real
// keyboard reports this is checked by hand, in the iOS Simulator, on components/menu and /search.
test.describe("a panel over the on-screen keyboard", () => {
  test.use({ viewport: { width: 390, height: 760 } })

  const SCREEN = 760
  const KEYBOARD = 340
  const VISIBLE = SCREEN - KEYBOARD

  const raise = (page, { keyboard = KEYBOARD, panned = 0 } = {}) =>
    page.evaluate(
      ({ keyboard, panned }) => {
        const viewport = window.visualViewport
        const height = window.innerHeight - keyboard
        Object.defineProperty(viewport, "height", { get: () => height, configurable: true })
        Object.defineProperty(viewport, "offsetTop", { get: () => panned, configurable: true })
        viewport.dispatchEvent(new Event("resize"))
        viewport.dispatchEvent(new Event("scroll"))
      },
      { keyboard, panned },
    )

  const bottom = (locator) =>
    locator.evaluate((element) => Math.round(element.getBoundingClientRect().bottom))

  // The page scrolled so the trigger's bottom edge is `at` pixels from the window's top.
  const lineUp = (trigger, at) =>
    trigger.evaluate((element, at) => {
      scrollBy(0, element.getBoundingClientRect().bottom - at)
    }, at)

  test.describe("a menu", () => {
    const trigger = (page) => page.getByRole("button", { name: "Project actions", exact: true })
    const menu = (page) => page.getByRole("menu")

    test.beforeEach(async ({ page }) => {
      await visit(page, "components/menu")
      await lineUp(trigger(page), 380)
    })

    test("opened with the keyboard up, stays above it", async ({ page }) => {
      await raise(page)
      await trigger(page).click()
      await expect(menu(page)).toBeVisible()
      await settled(page)
      expect(await bottom(menu(page))).toBeLessThanOrEqual(VISIBLE)
    })

    test("is placed again when the keyboard rises under it, and when it goes", async ({ page }) => {
      await trigger(page).click()
      await expect(menu(page)).toBeVisible()
      await settled(page)
      const rest = await bottom(menu(page))
      // The menu only has something to do if the keyboard would cover it.
      expect(rest).toBeGreaterThan(VISIBLE)
      await raise(page)
      await expect.poll(() => bottom(menu(page))).toBeLessThanOrEqual(VISIBLE)
      await raise(page, { keyboard: 0 })
      await expect.poll(() => bottom(menu(page))).toBe(rest)
    })
  })

  test("a search dropdown's results end where the keyboard begins", async ({ page }) => {
    await visit(page, "components/search")
    const dialog = page.getByRole("dialog", { name: "Search cafes", exact: true })
    const button = page.getByRole("button", { name: "Station, area or cafe…" })
    await lineUp(button, 140)
    await raise(page)
    await button.click()
    await expect(dialog.getByRole("searchbox")).toBeFocused()
    await settled(page)
    expect(await bottom(dialog.locator(".lc-search-stack"))).toBeLessThanOrEqual(VISIBLE)
    expect(await bottom(dialog.locator("[data-slot=search-panel]"))).toBeLessThanOrEqual(VISIBLE)
  })
})
