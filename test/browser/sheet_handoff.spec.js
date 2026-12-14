import { expect, settled, test, visit } from "./support.js"

// The hand-off from a sheet's scrolling content to the sheet's drag, in one touch, where no test
// browser scrolls for a finger and only Chromium has a Touch to make: the touch's events are plain
// ones that carry its lists, and the content's scroll is set as the browser would have, which
// holds what the sheet does with them in every engine.
// What a real finger does is in sheet_drag.spec.js (Chromium's own touch input) and was checked by
// hand in the iOS Simulator.
test.describe("a sheet joins a touch its content scrolled", () => {
  test.use({ viewport: { width: 390, height: 760 }, hasTouch: true })

  // One finger on `selector`, at `y`. A move the browser scrolls with can't be cancelled.
  const touch = (page, selector, type, y, { scrollTop } = {}) =>
    page.evaluate(
      async ([selector, type, y, scrollTop]) => {
        const target = document.querySelector(selector)
        const scroller = target.closest("form, dialog, .lc-snap-sheet-body")
        if (scrollTop !== null) scroller.scrollTop = scrollTop
        const finger = { identifier: 1, target, clientX: 195, clientY: y }
        const touches = type === "touchend" ? [] : [finger]
        const event = new Event(type, { bubbles: true, cancelable: type !== "touchmove" })
        target.dispatchEvent(
          Object.assign(event, { touches, targetTouches: touches, changedTouches: [finger] }),
        )
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      },
      [selector, type, y, scrollTop ?? null],
    )
  const top = (locator) => locator.evaluate((element) => element.getBoundingClientRect().top)
  const overscroll = (locator) => locator.evaluate((element) => element.style.overscrollBehaviorY)

  test("a form can bounce without taking the header with it", async ({ page }) => {
    await visit(page, "fixtures/sheets")
    const dialog = page.locator("#long-form")
    await dialog.evaluate((element) => element.showModal())
    await settled(page)
    const header = dialog.locator('[data-slot="sheet-header"]')
    const form = dialog.locator("form")
    const first = dialog.locator("#long-form-name")
    const rest = await top(header)
    const before = await top(first)
    // Desktop engines clamp negative scrollTop. Verify the native scroll
    // boundary excludes the header, while the form keeps its elastic edge.
    await expect(dialog).toHaveCSS("overflow-y", "clip")
    await expect(form).toHaveCSS("overflow-y", "auto")
    await expect(form).toHaveCSS("overscroll-behavior-y", "contain")
    await form.evaluate((element) => {
      element.scrollTop = 60
    })
    expect(await top(first)).toBe(before - 60)
    expect(await top(header)).toBe(rest)
    expect(await dialog.evaluate((element) => element.scrollTop)).toBe(0)
  })

  test("a dialog sheet follows the pull from where its content reached the top, and no higher than its rest", async ({
    page,
  }) => {
    await visit(page, "fixtures/sheets")
    const dialog = page.locator("#long-form")
    await dialog.evaluate((element) => element.showModal())
    await settled(page)
    const rest = await top(dialog)
    const field = "#long-form-email-label"

    await touch(page, field, "touchstart", 300, { scrollTop: 80 })
    await touch(page, field, "touchmove", 340, { scrollTop: 40 })
    expect(await top(dialog)).toBe(rest)
    expect(await overscroll(dialog.locator("form"))).toBe("none")
    await touch(page, field, "touchmove", 380, { scrollTop: 8 })
    expect(await top(dialog)).toBe(rest)
    // At its top, and pulled on: the sheet's, from where the finger was.
    await touch(page, field, "touchmove", 440, { scrollTop: 0 })
    expect(await top(dialog)).toBeCloseTo(rest + 60, 0)
    await touch(page, field, "touchmove", 500)
    expect(await top(dialog)).toBeCloseTo(rest + 120, 0)
    // Pushed back past there, the sheet stops at its rest: the content has the touch again.
    await touch(page, field, "touchmove", 330)
    expect(await top(dialog)).toBeCloseTo(rest, 0)
    await touch(page, field, "touchend", 330)
    await settled(page)
    expect(await top(dialog)).toBeCloseTo(rest, 0)
    expect(await overscroll(dialog.locator("form"))).toBe("")
    expect(await dialog.evaluate((element) => element.open)).toBe(true)
  })

  test("a push up gives the content its own bounce back, and a sideways touch is neither's", async ({
    page,
  }) => {
    await visit(page, "fixtures/sheets")
    const dialog = page.locator("#long-form")
    await dialog.evaluate((element) => element.showModal())
    await settled(page)
    const rest = await top(dialog)
    const field = "#long-form-email-label"

    await touch(page, field, "touchstart", 300, { scrollTop: 80 })
    await touch(page, field, "touchmove", 320, { scrollTop: 60 })
    expect(await overscroll(dialog.locator("form"))).toBe("none")
    await touch(page, field, "touchmove", 280, { scrollTop: 100 })
    expect(await overscroll(dialog.locator("form"))).toBe("")
    await touch(page, field, "touchend", 280)
    expect(await top(dialog)).toBe(rest)
  })

  test("a snap sheet at full follows the pull once its body is at its top", async ({ page }) => {
    await visit(page, "fixtures/sheets")
    await page.getByRole("button", { name: "Three heights" }).click()
    const sheet = page.locator("#results")
    await sheet.evaluate((element) => (element.dataset.snap = "full"))
    await settled(page)
    const full = await top(sheet)
    const row = "#results .lc-snap-sheet-body a"

    await touch(page, row, "touchstart", 300, { scrollTop: 50 })
    await touch(page, row, "touchmove", 350, { scrollTop: 6 })
    expect(await top(sheet)).toBe(full)
    await touch(page, row, "touchmove", 450, { scrollTop: 0 })
    expect(await top(sheet)).toBeCloseTo(full + 100, 0)
    await touch(page, row, "touchend", 450)
    await settled(page)
  })
})
