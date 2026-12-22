import { focusRingProblems } from "../../lib/lostcoords/ui/test/focus_ring.mjs"

// Safari moves focus to links and buttons only with Option+Tab unless "Keyboard navigation" is on.
export async function tab(page, { shift = false } = {}) {
  const webkit = page.context().browser()?.browserType().name() === "webkit"
  await page.keyboard.press(`${shift ? "Shift+" : ""}${webkit ? "Alt+" : ""}Tab`)
  // A Tab can leave the page or close a popup. Check the outline when there is one.
  const problems = await page.evaluate(focusRingProblems, { optional: true })
  if (problems.length) throw new Error(`Focus ring on ${page.url()}:\n- ${problems.join("\n- ")}`)
}
