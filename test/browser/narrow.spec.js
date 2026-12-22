import { screenLayoutProblems } from "../../lib/lostcoords/ui/test/screen_layout.mjs"
import { COMPONENT_PAGES, expect, test, visit } from "./support.js"

test.describe("narrow", () => {
  test.use({ viewport: { width: 320, height: 640 }, reducedMotion: "reduce" })

  // Pages that fail today, each with the finding that owns the fix. A key is a page, or a page
  // and an engine ("components/glass@firefox"). Delete the line when the finding is fixed.
  const KNOWN = {}

  // Every animation that can end has ended. settled() waits for all of them, and some never
  // end: a spinner, a skeleton, a scroll-driven fade, and in WebKit a transition on an element
  // that is not rendered (inside a closed collapsible), which stays pending.
  const atRest = (page) =>
    page.waitForFunction(() =>
      document.getAnimations().every((animation) => {
        const endless = animation.effect?.getComputedTiming().endTime === Number.POSITIVE_INFINITY
        const scrolled = animation.timeline && !(animation.timeline instanceof DocumentTimeline)
        const unseen = animation.effect?.target && !animation.effect.target.checkVisibility()
        return (
          endless || scrolled || unseen || !["running", "pending"].includes(animation.playState)
        )
      }),
    )

  const sideways = (page) =>
    page.evaluate(screenLayoutProblems, {
      scope: "[data-example-preview]",
      documentWidth: true,
      touch: false,
    })

  for (const path of COMPONENT_PAGES) {
    test(`${path}: the page does not scroll sideways at 320px`, async ({ page, browserName }) => {
      const known = KNOWN[path] ?? KNOWN[`${path}@${browserName}`]
      test.fixme(Boolean(known), known)
      await visit(page, path)
      await atRest(page)
      expect(await sideways(page)).toEqual([])
    })
  }

  test("the theme examples fit the preview with wider labels", async ({ page }) => {
    await visit(page, "components/theme")
    await page
      .locator("[data-example-preview] [data-lc-theme-switcher] > [data-slot=toggle-group-item]")
      .evaluateAll((items) => {
        for (const item of items) item.style.font = "18px monospace"
      })
    await atRest(page)
    expect(await sideways(page)).toEqual([])
  })
})
