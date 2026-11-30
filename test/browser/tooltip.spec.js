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
      const side = wrapper.dataset.side
      return {
        placed: side === "bottom" ? tipBox.top >= box.bottom : tipBox.bottom <= box.top,
        centered: Math.abs(tipBox.left + tipBox.width / 2 - (box.left + box.width / 2)) < 2,
        position: getComputedStyle(tip).position,
        border: getComputedStyle(tip).borderTopWidth,
      }
    })
  }

  test.beforeEach(async ({ page }) => {
    await visit(page, "components/tooltip")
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

  test("the tooltip drops the popover border", async ({ page }) => {
    expect((await shown(page)).border).toBe("0px")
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

  test("the closed tooltip returns to its place", async ({ page }) => {
    await hoverOpen(page)
    await page.mouse.move(0, 0)
    await expect(tip(page)).not.toHaveAttribute("popover")
  })
})
