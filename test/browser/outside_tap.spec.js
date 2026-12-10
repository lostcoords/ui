import { expect, test, visit } from "./support.js"

// Safari on iOS before 18.3 doesn't close a popover on a tap outside it. The kit's panels are
// manual popovers, which no browser closes on its own: the kit closes them on a press that starts
// outside. Here a touch screen taps beside an open panel, in each engine. In WebKit a tap on
// something that can't take focus leaves focus in the panel, so only the kit's press closes it;
// Chromium moves focus, which closes it too. WebKit here is not iOS Safari: this proves the kit
// closes the panel on a touch's press, not what iOS 17.5 sends.
test.describe("an outside tap on a touch screen", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  // A point on the screen outside panel and trigger, on something a tap doesn't act on.
  const quietPoint = async (page, panel, trigger) =>
    page.evaluate(
      ([panel, trigger]) => {
        const boxes = [panel, trigger].map((element) => element.getBoundingClientRect())
        for (let y = window.innerHeight - 24; y > 24; y -= 16) {
          for (let x = 24; x < window.innerWidth - 24; x += 16) {
            if (
              boxes.some(
                (box) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom,
              )
            )
              continue
            const hit = document.elementFromPoint(x, y)
            if (
              !hit ||
              hit.closest(
                "a, button, input, select, textarea, label, summary, [tabindex], [popover], dialog",
              )
            )
              continue
            return { x, y }
          }
        }
        return null
      },
      [await panel.elementHandle(), await trigger.elementHandle()],
    )

  const tapsOutside = async (page, panel, trigger) => {
    await expect(panel).toHaveAttribute("popover", "manual")
    const point = await quietPoint(page, panel, trigger)
    expect(point).not.toBeNull()
    await page.touchscreen.tap(point.x, point.y)
    await expect(panel).toBeHidden()
    await expect(trigger).toHaveAttribute("aria-expanded", "false")
  }

  test("closes a menu", async ({ page }) => {
    await visit(page, "components/menu")
    const trigger = page.getByRole("button", {
      name: "Project actions",
      exact: true,
    })
    await trigger.tap()
    const menu = page.locator('[role="menu"]:popover-open')
    await expect(menu).toBeVisible()
    await tapsOutside(page, menu, trigger)
  })

  test("closes a popover", async ({ page }) => {
    await visit(page, "components/popover")
    const trigger = page.getByRole("button", {
      name: "Project details",
      exact: true,
    })
    await trigger.tap()
    const popover = page.getByRole("dialog", { name: "Design system" })
    await expect(popover).toBeVisible()
    await tapsOutside(page, popover, trigger)
  })

  test("closes a combobox's list", async ({ page }) => {
    await visit(page, "components/combobox")
    const field = page.getByRole("combobox", { name: "Paid by" })
    await field.tap()
    const list = page.locator(".lc-combobox-panel:popover-open")
    await expect(list).toBeVisible()
    await tapsOutside(page, list, field)
  })
})
