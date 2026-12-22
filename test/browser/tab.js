import { expect } from "@playwright/test"
import { focusRingProblems } from "../../lib/lostcoords/ui/test/focus_ring.mjs"

// Safari moves focus to links and buttons only with Option+Tab unless "Keyboard navigation" is on.
export async function tab(page, { shift = false } = {}) {
  const webkit = page.context().browser()?.browserType().name() === "webkit"
  await page.keyboard.press(`${shift ? "Shift+" : ""}${webkit ? "Alt+" : ""}Tab`)
  // A menu can stay on top of its trigger during the exit transition.
  await expect.poll(() => page.evaluate(focusRingProblems, { optional: true })).toEqual([])
}
