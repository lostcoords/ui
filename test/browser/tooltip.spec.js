import { expect, test, visit } from "./support.js"

// Tooltips open in the top layer, above their trigger.
test.describe("tooltip layer", () => {
  const trigger = (page) =>
    page.locator('#example-0 [data-slot="tooltip"] [aria-describedby]').first()
  const tip = (page) => page.locator('#example-0 [role="tooltip"]').first()
  const isOpen = (page) => tip(page).evaluate((tip) => tip.matches(":popover-open"))
  const hoverOpen = async (page) => {
    await trigger(page).hover({ force: true })
    await expect.poll(() => isOpen(page)).toBe(true)
  }
  // Open and done fading in, measured against its wrapper.
  const shown = async (page) => {
    await hoverOpen(page)
    await expect(tip(page)).toHaveCSS("opacity", "1")
    return tip(page).evaluate((tip) => {
      const wrapper = tip.closest('[data-slot="tooltip"]')
      const tipBox = tip.getBoundingClientRect()
      const box = wrapper.getBoundingClientRect()
      return {
        placed:
          tip.dataset.placed === "bottom" ? tipBox.top >= box.bottom : tipBox.bottom <= box.top,
        centered: Math.abs(tipBox.left + tipBox.width / 2 - (box.left + box.width / 2)) < 2,
        position: getComputedStyle(tip).position,
        border: getComputedStyle(tip).borderTopColor,
      }
    })
  }

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/tooltip")
  })

  test("moving keyboard focus clears the previous tooltip before the next ring", async ({
    page,
  }) => {
    await page.keyboard.press("Tab")
    await trigger(page).focus()
    expect(await isOpen(page)).toBe(true)
    const stillOpen = await trigger(page).evaluate((button) => {
      const tip = button.closest(".lc-tooltip").querySelector('[role="tooltip"]')
      const next = document.createElement("button")
      document.body.append(next)
      next.focus()
      return tip.matches(":popover-open")
    })
    expect(stillOpen).toBe(false)
  })

  test("hover waits for the pointer to settle and keyboard focus skips the wait", async ({
    page,
  }) => {
    await hoverOpen(page)
    await expect(tip(page)).toHaveCSS("transition-delay", "0.6s")
    await trigger(page).focus()
    await expect(tip(page)).toHaveCSS("transition-delay", "0s")
  })

  test("the tooltip sits beside its trigger", async ({ page }) => {
    expect((await shown(page)).placed).toBe(true)
  })

  test("the tooltip stays centred on its trigger", async ({ page }) => {
    expect((await shown(page)).centered).toBe(true)
  })

  test("the open tooltip is pinned in the top layer", async ({ page }) => {
    expect((await shown(page)).position).toBe("fixed")
  })

  test("the tooltip reserves its border for forced colors", async ({ page }) => {
    expect((await shown(page)).border).toBe("rgba(0, 0, 0, 0)")
  })

  test("Escape closes the tooltip", async ({ page }) => {
    await hoverOpen(page)
    await page.keyboard.press("Escape")
    await expect.poll(() => isOpen(page)).toBe(false)
  })

  test("the tooltip opens again after the pointer leaves", async ({ page }) => {
    await hoverOpen(page)
    await page.keyboard.press("Escape")
    await expect.poll(() => isOpen(page)).toBe(false)
    await page.mouse.move(0, 0)
    await hoverOpen(page)
  })

  test("the tooltip closes once the pointer leaves", async ({ page }) => {
    await hoverOpen(page)
    await page.mouse.move(0, 0)
    await expect.poll(() => isOpen(page)).toBe(false)
  })

  // OVERLAYS-5: content shown on hover can itself be hovered.
  test("the pointer can move from the trigger onto the tooltip", async ({ page }) => {
    await shown(page)
    const box = await tip(page).boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 })
    // Over the tooltip the pointer has not left its wrapper, so nothing asks it to close.
    await expect.poll(() => tip(page).evaluate((tip) => tip.matches(":hover"))).toBe(true)
    expect(await isOpen(page)).toBe(true)
  })
})

// One set of listeners on the document shows every tooltip, so a tooltip costs nothing until it is
// hovered or focused, and one that arrives later or leaves early needs nothing of its own.
test.describe("tooltip delegation", () => {
  const added = "#tooltips-added .lc-tooltip"
  const tip = (page, index) => page.locator(`${added} [data-slot="tooltip-content"]`).nth(index)
  const isOpen = (page, index) => tip(page, index).evaluate((tip) => tip.matches(":popover-open"))

  // Appends count copies of the example's tooltip: true icon button through a Turbo Stream, as a
  // server's response adds rows to a page that has loaded.
  const append = (page, count) =>
    page.evaluate((count) => {
      const source = document.querySelector("#example-0 .lc-tooltip:not(:has([aria-describedby]))")
      if (!document.querySelector("#tooltips-added")) {
        const list = Object.assign(document.createElement("div"), { id: "tooltips-added" })
        document.querySelector("#example-0").after(list)
      }
      const items = Array.from({ length: count }, () => source.outerHTML).join("")
      window.Turbo.renderStreamMessage(
        `<turbo-stream action="append" target="tooltips-added"><template>${items}</template></turbo-stream>`,
      )
    }, count)

  // Every listener still attached, as [target, type] for the document, the window and elements.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const live = []
      const { addEventListener, removeEventListener } = EventTarget.prototype
      const capture = (options) => Boolean(typeof options === "object" ? options?.capture : options)
      const find = (target, type, listener, options) =>
        live.findIndex(
          (entry) =>
            entry.target === target &&
            entry.type === type &&
            entry.listener === listener &&
            entry.capture === capture(options),
        )
      EventTarget.prototype.addEventListener = function (type, listener, options) {
        if (listener && find(this, type, listener, options) < 0)
          live.push({ target: this, type, listener, capture: capture(options) })
        return addEventListener.call(this, type, listener, options)
      }
      EventTarget.prototype.removeEventListener = function (type, listener, options) {
        const index = find(this, type, listener, options)
        if (index >= 0) live.splice(index, 1)
        return removeEventListener.call(this, type, listener, options)
      }
      window.liveListeners = () =>
        live.map(({ target, type }) => [
          target === document ? "document" : target === window ? "window" : target.nodeName,
          type,
        ])
      window.tooltipListeners = () =>
        live.filter(({ target }) => target.closest?.(".lc-tooltip")).length
    })
    await visit(page, "components/tooltip")
  })

  test("one set of listeners serves every tooltip, however many there are", async ({ page }) => {
    const before = await page.evaluate(() => window.liveListeners())
    await append(page, 200)
    await expect(page.locator(added)).toHaveCount(200)
    await page.locator(`${added} button`).nth(150).hover()
    await expect.poll(() => isOpen(page, 150)).toBe(true)
    await page.mouse.move(0, 0)
    await expect.poll(() => isOpen(page, 150)).toBe(false)

    expect(await page.evaluate(() => window.tooltipListeners())).toBe(0)
    expect(await page.evaluate(() => window.liveListeners())).toEqual(before)
    expect(
      await page.locator(".lc-tooltip[data-controller], .lc-tooltip [data-action]").count(),
    ).toBe(0)
  })

  test("a tooltip a Turbo Stream adds after load shows on hover and Escape hides it", async ({
    page,
  }) => {
    await append(page, 1)
    await page.locator(`${added} button`).hover()
    await expect.poll(() => isOpen(page, 0)).toBe(true)
    await page.keyboard.press("Escape")
    await expect.poll(() => isOpen(page, 0)).toBe(false)
  })

  test("a tooltip a Turbo Stream adds after load shows on keyboard focus", async ({ page }) => {
    await append(page, 1)
    await page.mouse.move(0, 0)
    // Focus that follows a key press is keyboard focus, which :focus-visible shows.
    await page.keyboard.press("Shift")
    await page.locator(`${added} button`).focus()
    await expect.poll(() => isOpen(page, 0)).toBe(true)
    await page.locator(`${added} button`).blur()
    await expect.poll(() => isOpen(page, 0)).toBe(false)
  })

  test("an open tooltip taken off the page leaves nothing behind", async ({ page }) => {
    await page.mouse.move(0, 0)
    const before = await page.evaluate(() => window.liveListeners())
    await append(page, 1)
    await page.locator(`${added} button`).hover()
    await expect.poll(() => isOpen(page, 0)).toBe(true)
    await page.evaluate(() =>
      window.Turbo.renderStreamMessage(
        '<turbo-stream action="update" target="tooltips-added"><template></template></turbo-stream>',
      ),
    )
    await expect(page.locator(added)).toHaveCount(0)
    await expect.poll(() => page.evaluate(() => window.liveListeners())).toEqual(before)
    expect(await page.locator(":popover-open").count()).toBe(0)
  })
})
