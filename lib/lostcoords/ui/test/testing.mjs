// @lostcoords/ui/testing: what an app's Playwright tests import for the kit, in one module. The
// page, work and interaction checks are the ones the gem ships. started and settled are the waits
// for the kit's behaviours to start and for animations to end.
//
//   import { assertPage } from "@lostcoords/ui/testing"
//
//   await page.goto("/places")
//   await assertPage(page, { htmlBytes: 60_000 })
export { assertFocusRing, assertTabWalk } from "./focus_ring.mjs"
export { assertStableLayout } from "./interaction_layout.mjs"
export { assertPage, PAGE_BUDGET } from "./page_budget.mjs"
export { assertScreenLayout } from "./screen_layout.mjs"
export { assertSharedLayout } from "./shared_layout.mjs"
export { assertPageWork, assertWork, traceWork, waitForFrames } from "./work_budget.mjs"

/**
 * Waits until every behaviour the page's markup has asked for so far has started. The page's own
 * `lostcoords/ui` import resolves where an importmap names it; a bundled page has no such name, so
 * pass `entry`, the URL of a module that exports `started` (the entry that imports the host:
 * `export { started } from "@lostcoords/ui/hosts/htmx"`).
 */
export async function started(page, { entry = "lostcoords/ui" } = {}) {
  await page.evaluate((entry) => import(entry).then((ui) => ui.started()), entry)
}

/**
 * Waits until every animation and transition inside `selector` has finished, so boxes and colours
 * are at rest. An element that isn't rendered shows nothing and doesn't count, and neither does a
 * scroll-driven animation, which runs as long as the page can scroll.
 */
export async function settled(page, selector = "html") {
  await page.waitForFunction((selector) => {
    const root = document.querySelector(selector)
    if (!root) return false
    return document
      .getAnimations()
      .filter((animation) => root.contains(animation.effect?.target))
      .filter((animation) => animation.effect.target.checkVisibility())
      .filter(
        (animation) => !(window.ScrollTimeline && animation.timeline instanceof ScrollTimeline),
      )
      .every((animation) => animation.playState !== "running" && animation.playState !== "pending")
  }, selector)
}
