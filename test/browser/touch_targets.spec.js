import { screenLayoutProblems } from "../../lib/lostcoords/ui/test/screen_layout.mjs"
import { COMPONENT_PAGES, expect, test, visit } from "./support.js"

test.describe("touch targets", () => {
  // Pages a known kit defect fails today, by the finding that owns the fix. Delete a line when its
  // finding is fixed.
  const KNOWN = {}

  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: "reduce" })

  for (const path of COMPONENT_PAGES) {
    const known = KNOWN[path]
    test(`${path}: every control in an example is a 44px touch target`, async ({ page }) => {
      test.fixme(Boolean(known), known)
      await visit(page, path)
      expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true)
      expect(
        await page.evaluate(screenLayoutProblems, { scope: "[data-example-preview]", touch: true }),
      ).toEqual([])
    })
  }
})
