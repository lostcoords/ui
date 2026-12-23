import { assertFocusRing } from "../../lib/lostcoords/ui/test/testing.mjs"
import { expect, test, visit } from "./support.js"

test("nested scrollers preserve alignment and reveal outlines on Tab and back @LCUI-190-scroll", async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await visit(page, "components/button")
  await page.evaluate(() => {
    document.body.innerHTML = `
      <main style="padding:16px">
        <button id="before">Before</button>
        <div tabindex="0" class="lc-scroll-y" style="max-height:120px">
          <button id="first" class="lc-button">Start</button>
          <p style="height:240px">${"longword".repeat(10)}</p>
          <div tabindex="0" class="lc-scroll-x" style="display:grid;grid-template-columns:85% 30%">
            <button id="left" class="lc-button">Start</button>
            <button id="right" class="lc-button">Finish</button>
          </div>
        </div>
      </main>`
  })
  const before = page.locator("#before")
  await before.focus()
  const start = await before.boundingBox()
  const first = await page.locator("#first").boundingBox()
  const left = await page.locator("#left").boundingBox()
  const right = await page.locator("#right").boundingBox()
  expect(right.x - left.x - left.width).toBeGreaterThanOrEqual(4)
  expect(first.x).toBe(start.x)
  expect(first.y).toBe(start.y + start.height)
  for (const [key, target] of [
    ["Tab", ".lc-scroll-y"],
    ["Tab", "#first"],
    ["Tab", ".lc-scroll-x"],
    ["Tab", "#left"],
    ["Tab", "#right"],
    ["Shift+Tab", "#left"],
    ["Shift+Tab", ".lc-scroll-x"],
    ["Shift+Tab", "#first"],
  ]) {
    // Safari includes buttons in the tab order with Option held.
    await page.keyboard.press(browserName === "webkit" ? `Alt+${key}` : key)
    await expect(page.locator(target)).toBeFocused()
    await assertFocusRing(page)
  }
  expect(
    await page.locator(".lc-scroll-y").evaluate((node) => node.scrollWidth - node.clientWidth),
  ).toBe(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test("a flush control keeps the outline inside the clipping edge", async ({ page }) => {
  await visit(page, "components/card")
  await page.evaluate(() => {
    document.body.innerHTML = `
      <div class="lc-card lc-card--padding-none"><button class="lc-button">Save</button></div>
      <div class="lc-carousel"><div data-slot="carousel-viewport">
        <div data-slot="carousel-slide"><button class="lc-button">Open</button></div>
      </div></div>
      <div class="lc-table-scroll"><table class="lc-table lc-table--padding-none">
        <tbody><tr><td><button class="lc-button">Edit</button></td></tr></tbody>
      </table></div>`
  })
  for (const theme of ["light", "dark"]) {
    await page.evaluate((theme) => {
      document.documentElement.dataset.theme = theme
    }, theme)
    for (const button of await page.locator(".lc-button").all()) {
      await button.focus()
      await assertFocusRing(page)
      // A pointer can rest on the focused button while its hover lift is active.
      await button.hover()
      await assertFocusRing(page)
      const visible = await button.evaluate((node) => {
        const css = getComputedStyle(node)
        return css.outlineColor !== css.backgroundColor
      })
      expect(visible).toBe(true)
    }
  }
})

test.describe("a touch scroller", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 640 } })

  test("a small control keeps its full hit area at the edges", async ({ page }) => {
    await visit(page, "components/button")
    await page.evaluate(() => {
      document.body.innerHTML = `
        <main style="padding:16px">
          <div class="lc-scroll-x" style="display:flex">
            <button class="lc-icon-button lc-icon-button--sm" aria-label="Add">+</button>
          </div>
        </main>`
    })
    const hit = await page.locator("button").evaluate((button) => {
      const rect = button.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      return [-21, 21].every(
        (d) =>
          document.elementFromPoint(cx + d, cy) === button &&
          document.elementFromPoint(cx, cy + d) === button,
      )
    })
    expect(hit).toBe(true)
  })
})
