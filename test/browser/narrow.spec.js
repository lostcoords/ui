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

  // What makes the page wider than a 320px screen. Three facts, each a list that must be empty:
  //   page:      the document scrolls sideways
  //   examples:  content of an example reaches past its preview panel, and nothing lets a person
  //              scroll to it (content clipped by an overflow-hidden frame counts: it is cut off)
  //   scrollers: content sits in a sideways scroller a keyboard cannot scroll: it has no tabindex,
  //              no name and nothing focusable inside to Tab to (WCAG 2.1.1, and axe's
  //              scrollable-region-focusable)
  const sideways = (page) =>
    page.evaluate(() => {
      const root = document.documentElement
      const found = { page: [], examples: [], scrollers: [] }
      const name = (element) =>
        `${element.tagName.toLowerCase()}${element.dataset.slot ? `[data-slot=${element.dataset.slot}]` : ""} in ${element.closest("section[id]")?.id ?? "the page"}`
      // The ancestors that can clip or scroll an element: its containing blocks. An absolutely
      // positioned element (an sr-only input, say) escapes every ancestor between it and the
      // nearest positioned one.
      const frames = (element) => {
        const chain = []
        let position = getComputedStyle(element).position
        for (
          let frame = element.parentElement;
          frame && position !== "fixed";
          frame = frame.parentElement
        ) {
          const own = getComputedStyle(frame).position
          if (position === "absolute" && own === "static") continue
          chain.push(frame)
          position = own
        }
        return chain
      }
      if (root.scrollWidth > root.clientWidth) {
        found.page.push(
          `the document is ${root.scrollWidth}px wide in a ${root.clientWidth}px viewport`,
        )
        // Name what does it: the innermost elements past the right edge that no frame inside
        // the viewport clips. A hidden element widens the page too.
        const past = (element) => element.getBoundingClientRect().right > root.clientWidth + 1
        const wide = [...document.body.querySelectorAll("*")].filter(
          (element) =>
            element.checkVisibility() &&
            element.getBoundingClientRect().width > 0 &&
            past(element) &&
            !frames(element).some(
              (frame) => getComputedStyle(frame).overflowX !== "visible" && !past(frame),
            ),
        )
        for (const element of wide
          .filter((element) => !wide.some((other) => element !== other && element.contains(other)))
          .slice(0, 6))
          found.page.push(
            `${name(element)} reaches ${Math.round(element.getBoundingClientRect().right)}px${element.checkVisibility({ visibilityProperty: true }) ? "" : " (hidden)"}`,
          )
      }
      const scrolls = (element) => /auto|scroll/.test(getComputedStyle(element).overflowX)
      const reachable = (element) =>
        element.tabIndex >= 0 ||
        element.hasAttribute("aria-label") ||
        element.hasAttribute("aria-labelledby") ||
        Boolean(
          element.querySelector(
            "a[href], button:enabled, input:enabled, select:enabled, textarea:enabled, [tabindex]:not([tabindex^='-'])",
          ),
        )
      const seen = new Set()
      for (const panel of document.querySelectorAll("[data-example-preview]")) {
        const edge = panel.getBoundingClientRect()
        for (const element of panel.querySelectorAll("*")) {
          if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
            continue
          const box = element.getBoundingClientRect()
          if (box.width === 0 || box.height === 0) continue
          if (box.right <= edge.right + 1 && box.left >= edge.left - 1) continue
          const scroller = frames(element).find((frame) => panel.contains(frame) && scrolls(frame))
          const culprit = scroller ?? element
          // Report the outermost element that sticks out, not each of its children.
          if (!scroller && [...seen].some((other) => other.contains(element))) continue
          if (seen.has(culprit)) continue
          seen.add(culprit)
          if (!scroller)
            found.examples.push(
              `${name(element)} spans ${Math.round(box.left)} to ${Math.round(box.right)}, its panel ${Math.round(edge.left)} to ${Math.round(edge.right)}`,
            )
          else if (!reachable(scroller))
            found.scrollers.push(
              `${name(scroller)} scrolls sideways with no tabindex, no label and nothing focusable inside`,
            )
        }
      }
      return found
    })

  for (const path of COMPONENT_PAGES) {
    test(`${path}: the page does not scroll sideways at 320px`, async ({ page, browserName }) => {
      const known = KNOWN[path] ?? KNOWN[`${path}@${browserName}`]
      test.fixme(Boolean(known), known)
      await visit(page, path)
      await atRest(page)
      expect(await sideways(page)).toEqual({ page: [], examples: [], scrollers: [] })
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
    expect(await sideways(page)).toEqual({ page: [], examples: [], scrollers: [] })
  })
})
