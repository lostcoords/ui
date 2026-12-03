import { expect, settled, test, visit } from "./support.js"

// The sticky header stays above content scrolled under it.
test.describe("the sticky layer", () => {
  // Scrolls the first code block under the header and reads what is painted where they overlap.
  const scrolledUnder = async (page) => {
    await visit(page, "components/button")
    const target = await page.evaluate(() => {
      const code = document.querySelector("pre")
      const top = Math.round(code.getBoundingClientRect().top + window.scrollY - 40)
      window.scrollTo(0, top)
      return top
    })
    await page.waitForFunction((target) => Math.abs(window.scrollY - target) <= 1, target)
    // The header's glass shows once the page has scrolled. The page's spinners never stop.
    await expect(
      page.locator("header.lc-app-header").first().locator("[data-slot=app-header-glass]"),
    ).toHaveCSS("opacity", "1")
    await settled(page, "header.lc-app-header")
    return page.evaluate(() => {
      const header = document.querySelector("header.lc-app-header")
      const box = header.getBoundingClientRect()
      const codeBox = document.querySelector("pre").getBoundingClientRect()
      const x = codeBox.left + 40
      const y = box.top + box.height / 2
      return {
        overlaps: codeBox.top < y && codeBox.bottom > y,
        onTop: header.contains(document.elementFromPoint(x, y)),
        zIndex: getComputedStyle(header).zIndex,
        isolated: getComputedStyle(document.querySelector("main")).isolation,
      }
    })
  }

  test("a code block scrolls under the sticky header", async ({ page }) => {
    expect((await scrolledUnder(page)).overlaps).toBe(true)
  })

  test("the sticky header paints above the code block", async ({ page }) => {
    const covered = await scrolledUnder(page)
    expect(covered.overlaps).toBe(true)
    expect(covered.onTop).toBe(true)
  })

  test("z-sticky resolves to the sticky layer", async ({ page }) => {
    expect((await scrolledUnder(page)).zIndex).toBe("20")
  })

  test("the docs main content is isolated", async ({ page }) => {
    expect((await scrolledUnder(page)).isolated).toBe("isolate")
  })
})
