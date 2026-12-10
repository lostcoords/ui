import { expect, settled, test, visit } from "./support.js"

// lc_dialog side: — a drawer at every width: the screen's full height against its start or end
// edge, sliding in from it.

const drawer = (page, name) => page.getByRole("dialog", { name })

// Opens a drawer from its trigger and returns its box at rest, with the window's width.
async function openDrawer(page, trigger, name) {
  await page.getByRole("button", { name: trigger, exact: true }).click()
  await expect(drawer(page, name)).toBeVisible()
  await settled(page)
  return drawer(page, name).evaluate((dialog) => {
    const { left, right, top, height, width } = dialog.getBoundingClientRect()
    return { left, right, top, height, width, window: window.innerWidth, screen: innerHeight }
  })
}

for (const [label, viewport] of [
  ["on a desktop", { width: 1440, height: 900 }],
  ["on a phone", { width: 390, height: 844 }],
]) {
  test.describe(label, () => {
    test.use({ viewport })

    test.beforeEach(async ({ page }) => {
      await visit(page, "components/dialog")
    })

    test("side: :start stands against the start edge, the screen's full height", async ({
      page,
    }) => {
      const box = await openDrawer(page, "Menu", "Atlas")
      expect(box.left).toBe(0)
      expect([box.top, box.height]).toEqual([0, box.screen])
      // sm wide, with a strip of the page left to tap out on.
      expect(box.width).toBe(Math.min(384, box.window - 48))
    })

    test("side: :end stands against the end edge, out to the window's", async ({ page }) => {
      const box = await openDrawer(page, "Page filters", "Page filters")
      expect(Math.abs(box.right - box.window)).toBeLessThan(1)
      expect([box.top, box.height]).toEqual([0, box.screen])
    })

    test("a drawer slides in from its edge", async ({ page }) => {
      const sliding = await page.evaluate(() => {
        const trigger = [...document.querySelectorAll("button")].find(
          (button) => button.getAttribute("aria-label") === "Menu",
        )
        trigger.click()
        const dialog = document.getElementById(trigger.getAttribute("aria-controls"))
        const transition = dialog
          .getAnimations()
          .find((animation) => animation.transitionProperty === "transform")
        const from = transition?.effect.getKeyframes()[0]?.transform ?? null
        return { open: dialog.open, from }
      })
      expect(sliding.open).toBe(true)
      // Off the screen to the left: translateX(-100%), or the matrix it computes to.
      expect(sliding.from).toMatch(/^(translateX\(-100%\)|matrix\(1, 0, 0, 1, -\d)/)
    })

    test("Escape closes it and hands focus back to its trigger", async ({ page }) => {
      await openDrawer(page, "Menu", "Atlas")
      await page.keyboard.press("Escape")
      await expect(drawer(page, "Atlas")).toBeHidden()
      await expect(page.getByRole("button", { name: "Menu", exact: true })).toBeFocused()
    })
  })
}

test.describe("in a right-to-left page", () => {
  test("side: :start stands against the right edge", async ({ page }) => {
    await visit(page, "components/dialog")
    await page.evaluate(() => document.documentElement.setAttribute("dir", "rtl"))
    const box = await openDrawer(page, "Menu", "Atlas")
    expect(Math.abs(box.right - box.window)).toBeLessThan(1)
  })
})

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" })

  test("a drawer fades in place instead of sliding", async ({ page }) => {
    await visit(page, "components/dialog")
    const moved = await page.evaluate(() => {
      const trigger = [...document.querySelectorAll("button")].find(
        (button) => button.getAttribute("aria-label") === "Menu",
      )
      trigger.click()
      const dialog = document.getElementById(trigger.getAttribute("aria-controls"))
      return dialog
        .getAnimations()
        .some((animation) => animation.transitionProperty === "transform")
    })
    expect(moved).toBe(false)
  })
})
