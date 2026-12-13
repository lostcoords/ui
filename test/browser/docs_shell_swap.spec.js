import { expect, test, visit } from "./support.js"

// The docs site's sidebar (lc_docs_shell: a vertical nav list in a scroll-keeper) measured frame by
// frame over a visit, as nav_swap.spec.js measures a frame swap (LCUI-86): the indicator is on the
// current link in every frame, and no frame paints the new page beside the old sidebar scroll.

const sidebar = "[data-slot=docs-shell-sidebar]"

// Samples every frame from the press until the new page is in and a few frames more.
async function visitFrom(page, link, { slow }) {
  // A slow answer is held until the page has been sampled for 40 frames after the press.
  let release
  const gate = new Promise((resolve) => {
    release = resolve
  })
  if (slow)
    await page.route("**/*", async (route) => {
      if (route.request().resourceType() === "document") await gate
      await route.continue()
    })
  const from = new URL(page.url()).pathname
  await page.evaluate(
    ({ from, sidebar }) => {
      const samples = (window.samples = [])
      const step = () => {
        const nav = document.querySelector(`${sidebar} nav, [data-slot=docs-shell-menu] nav`)
        const mark = nav?.querySelector("[data-slot=nav-list-indicator]")
        const current = nav?.querySelector("[aria-current=page]")
        const box = (element) => element.getBoundingClientRect()
        samples.push({
          arrived: location.pathname !== from && document.readyState !== "loading",
          bar: document.querySelector(sidebar)?.scrollTop,
          y: scrollY,
          gap:
            mark && current && getComputedStyle(mark).display !== "none"
              ? Math.abs(box(mark).top - box(current).top)
              : 0,
        })
        if (samples.length < 120) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    },
    { from, sidebar },
  )
  await link.evaluate((element) => element.click())
  if (slow) {
    await page.waitForFunction(() => window.samples.length >= 40)
    release()
  }
  await expect.poll(() => page.url()).not.toContain(from)
  await page.waitForFunction(() => window.samples.length >= 120)
  return page.evaluate(() => window.samples)
}

for (const slow of [false, true]) {
  test.describe(`${slow ? "a slow" : "a prefetched"} visit`, () => {
    test.describe("at lg", () => {
      test.use({ viewport: { width: 1280, height: 600 } })

      test("the sidebar's indicator is on its link in every frame and its scroll is kept as the page paints", async ({
        page,
      }) => {
        await visit(page, "components/button")
        const aside = page.locator(sidebar)
        await aside.evaluate((element) => {
          element.scrollTo({ top: 200, behavior: "instant" })
        })
        // A link in view, so the page's arrival has nothing to reveal.
        const index = await aside.evaluate((element) => {
          const frame = element.getBoundingClientRect()
          const links = [...element.querySelectorAll("a[href^='/']:not([aria-current=page])")]
          return links.findIndex((link) => {
            const box = link.getBoundingClientRect()
            return (
              box.top > Math.max(frame.top, 0) + 40 &&
              box.bottom < Math.min(frame.bottom, innerHeight) - 40
            )
          })
        })
        expect(index).toBeGreaterThan(-1)
        const link = aside.locator("a[href^='/']:not([aria-current=page])").nth(index)
        if (!slow) await link.hover()
        const samples = await visitFrom(page, link, { slow })
        const first = samples.findIndex((sample) => sample.arrived)
        expect(first).toBeGreaterThan(-1)
        for (const sample of samples) expect(sample.gap, JSON.stringify(sample)).toBeLessThan(1)
        // Once the new page paints, the sidebar is where it was when the link was pressed.
        for (const sample of samples.slice(first))
          expect(
            Math.abs(sample.bar - samples[0].bar),
            JSON.stringify(samples[first]),
          ).toBeLessThan(2)
      })
    })

    test.describe("below lg", () => {
      test.use({ viewport: { width: 700, height: 600 } })

      test("the menu's indicator is on its link in every frame, and the new page paints at the top", async ({
        page,
      }) => {
        await visit(page, "components/button")
        await page
          .locator("[data-slot=docs-shell-menu] summary, [data-slot=docs-shell-menu] button")
          .first()
          .click()
        const link = page
          .locator("[data-slot=docs-shell-menu] a[href^='/']:not([aria-current=page])")
          .nth(3)
        if (!slow) await link.hover()
        const samples = await visitFrom(page, link, { slow })
        const first = samples.findIndex((sample) => sample.arrived)
        expect(first).toBeGreaterThan(-1)
        for (const sample of samples) expect(sample.gap, JSON.stringify(sample)).toBeLessThan(1)
        for (const sample of samples.slice(first)) expect(sample.y).toBe(0)
      })
    })
  })
}
