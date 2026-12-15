import { assertStableLayout } from "../../lib/lostcoords/ui/test/testing.mjs"
import { expect, settled, test, visit } from "./support.js"

for (const width of [390, 1120, 1440]) {
  test(`the docs search stays in place as header controls arrive at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await visit(page, "components/card")
    const actions = "body > header [data-slot=app-header-actions]"
    const toolbar = page.locator(actions)
    const controls = await toolbar.evaluateHandle((element) =>
      Array.from(element.children)
        .slice(1)
        .map((child) => {
          child.remove()
          return child
        }),
    )
    try {
      // A streamed page can paint the search before receiving the controls that follow it.
      await assertStableLayout(
        page,
        () => toolbar.evaluate((element, children) => element.append(...children), controls),
        { elements: [`${actions} [data-slot=search-trigger]`] },
      )
      await expect(toolbar.getByRole("button", { name: /^Switch to .+ theme$/ })).toBeVisible()
      await expect(toolbar.getByRole("button", { name: /^Color palette/ })).toBeVisible()
      const source = toolbar.getByRole("link", { name: "Source on GitHub" })
      if (width >= 640) await expect(source).toBeVisible()
      else await expect(source).toBeHidden()
    } finally {
      await controls.dispose()
    }
  })
}

test.describe("the app header behind a phone sheet", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test("the scrolled header keeps its glass while the page is locked behind the sheet", async ({
    page,
  }) => {
    await visit(page, "components/dialog")
    const sheet = page.locator('dialog[data-lc-sheet-detents="medium large"]')
    const trigger = page.locator(`[data-lc-dialog-open="${await sheet.getAttribute("id")}"]`)
    await trigger.evaluate((element) => element.scrollIntoView())
    expect(await page.evaluate(() => window.scrollY), "the page is scrolled").toBeGreaterThan(0)
    await trigger.click()
    await expect.poll(() => sheet.evaluate((dialog) => dialog.open)).toBe(true)
    await expect
      .poll(() => page.evaluate(() => document.documentElement.hasAttribute("data-lc-scroll-lock")))
      .toBe(true)
    await settled(page)
    await expect(page.locator("body > header [data-slot=app-header-glass]")).toHaveCSS(
      "opacity",
      "1",
    )
  })
})

// LAYOUT-10: the glass shows only once the page has scrolled, driven by the scroll, with no script.
test.describe("the app header's glass", () => {
  test("is clear at the top of the page and shows after a scroll", async ({ page }) => {
    await visit(page, "components/button")
    const glass = page.locator("body > header [data-slot=app-header-glass]")
    const driven = await page.evaluate(() => CSS.supports("animation-timeline: scroll()"))
    await expect(glass).toHaveCSS("opacity", driven ? "0" : "1")
    // The scroll switches it, and the glass eases in over its own transition rather than finishing
    // with the scroll. The test hears the transition begin: looked for a frame or two later, it can
    // already be over, as a frame can come after its 300ms (Linux WebKit at times draws none for a
    // second).
    const eased = await page.evaluate(
      (driven) =>
        new Promise((resolve) => {
          const glass = document.querySelector("body > header [data-slot=app-header-glass]")
          glass.addEventListener("transitionrun", (event) => {
            if (event.target === glass && event.propertyName === "opacity") resolve(true)
          })
          window.scrollTo(0, 400)
          setTimeout(() => resolve(false), driven ? 5_000 : 0)
        }),
      driven,
    )
    if (driven) expect(eased).toBe(true)
    await expect(glass).toHaveCSS("opacity", "1")
    await expect(page.locator("body > header")).not.toHaveAttribute("data-controller")
  })

  // The blur behind a glass nobody sees costs a pass over the page on every frame.
  test("blurs nothing while the glass is invisible", async ({ page }) => {
    await visit(page, "components/button")
    const glass = page.locator("body > header [data-slot=app-header-glass]")
    const filter = () => glass.evaluate((node) => getComputedStyle(node).backdropFilter)
    const driven = await page.evaluate(() => CSS.supports("animation-timeline: scroll()"))
    test.skip(!driven, "without scroll-driven animations the glass is always on")
    expect(await filter()).toBe("none")
    await page.evaluate(() => window.scrollTo(0, 400))
    await expect.poll(filter).toContain("blur")
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect.poll(filter).toBe("none")
  })

  test("takes its width, insets and padding from variables", async ({ page }) => {
    await visit(page, "components/app_header")
    const header = page.locator("[data-slot=app-header]:not(body > header)").first()
    const bar = header.locator("[data-slot=app-header-bar]")
    await header.evaluate((node) => {
      node.style.setProperty("--lc-app-header-bar-width", "40rem")
      node.style.setProperty("--lc-app-header-bar-inset-start", "10px")
      node.style.setProperty("--lc-app-header-padding-block-end", "40px")
    })
    await expect(bar).toHaveCSS("max-width", "640px")
    await expect(header).toHaveCSS("padding-bottom", "40px")
    const rest = await bar.evaluate((node) => Number.parseFloat(getComputedStyle(node).paddingLeft))
    // The page's scroll switches --lc-app-header-scrolled, which steps the content in; without
    // scroll-driven animations it is 1 from the start.
    const driven = await page.evaluate(() => CSS.supports("animation-timeline: scroll()"))
    test.skip(!driven, "the inset is only at its rest value before a scroll")
    await page.evaluate(() => window.scrollTo(0, 400))
    await expect
      .poll(() => bar.evaluate((node) => Number.parseFloat(getComputedStyle(node).paddingLeft)))
      .toBe(rest + 10)
  })

  // LAYOUT-2: an anchor lands below the header.
  test("the page's scroll padding clears the header", async ({ page }) => {
    await visit(page, "components/button")
    const [padding, bar] = await page.evaluate(() => [
      Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
      document.querySelector("body > header [data-slot=app-header-bar]").getBoundingClientRect()
        .bottom,
    ])
    expect(padding).toBeGreaterThanOrEqual(bar)
  })
})

test.describe("the app header's size", () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test("is a 56px bar between 12px of padding: 80px in all", async ({ page }) => {
    await visit(page, "components/button")
    const header = page.locator("body > header")
    const [bar, outer] = await Promise.all([
      header
        .locator("[data-slot=app-header-bar]")
        .evaluate((node) => node.getBoundingClientRect().height),
      header.evaluate((node) => node.getBoundingClientRect().height),
    ])
    expect(bar).toBe(56)
    expect(outer).toBe(80)
  })
})
