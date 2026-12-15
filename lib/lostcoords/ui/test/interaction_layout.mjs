/**
 * Asserts that selected anchors keep their viewport positions during an in-place update.
 * The action and optional settling condition are awaited while the page is sampled.
 */
export async function assertStableLayout(page, action, { elements, settle, tolerance, scroll }) {
  const monitor = await page.evaluateHandle(monitorLayout, { elements, tolerance, scroll })
  let problems
  try {
    await action()
    await settle?.()
    problems = await monitor.evaluate((stop) => stop(true))
  } finally {
    // Preserve a failed action or wait, including when it closed or navigated the page.
    if (!problems) await monitor.evaluate((stop) => stop(false)).catch(() => {})
    await monitor.dispose().catch(() => {})
  }
  if (problems.length) {
    throw new Error(`Layout moved during interaction on ${page.url()}:\n- ${problems.join("\n- ")}`)
  }
}

// The Capybara wrapper evaluates this same function. It keeps only the greatest excursion
// per axis, so a slow answer needs no more memory than a fast one.
export function monitorLayout({ elements, tolerance = 1, scroll = null }) {
  if (
    !Array.isArray(elements) ||
    !elements.length ||
    elements.some((selector) => typeof selector !== "string" || !selector.trim())
  ) {
    throw new TypeError("assertStableLayout needs one or more CSS selectors in elements")
  }
  if (!Number.isFinite(tolerance) || tolerance < 0) {
    throw new TypeError("assertStableLayout needs a finite, nonnegative tolerance in CSS pixels")
  }
  if (scroll != null && scroll !== false && (typeof scroll !== "string" || !scroll.trim())) {
    throw new TypeError("assertStableLayout scroll must be a CSS selector or false")
  }

  const locate = (selector) => {
    const matches = document.querySelectorAll(selector)
    return matches.length === 1 && matches[0].getClientRects().length ? matches[0] : null
  }
  const position = (selector) => {
    const box = locate(selector)?.getBoundingClientRect()
    return box && { x: box.x, y: box.y }
  }
  const scrollPosition = (selector) => {
    const element = locate(selector)
    return element && { x: element.scrollLeft, y: element.scrollTop }
  }
  const targets = [...new Set(elements)].map((selector) => [selector, () => position(selector)])
  if (scroll !== false)
    targets.push(["window scroll", () => ({ x: window.scrollX, y: window.scrollY })])
  if (scroll) targets.push([`${scroll} scroll`, () => scrollPosition(scroll)])

  const anchors = targets.map(([name, read]) => {
    const before = read()
    if (!before)
      throw new Error(`Layout anchor ${name} must match one rendered element before the action`)
    return { name, read, before, missing: false, x: 0, y: 0 }
  })
  const sample = () => {
    for (const anchor of anchors) {
      const now = anchor.read()
      if (now) {
        anchor.x = Math.max(anchor.x, Math.abs(now.x - anchor.before.x))
        anchor.y = Math.max(anchor.y, Math.abs(now.y - anchor.before.y))
      } else anchor.missing = true
    }
  }
  let frame
  const tick = () => {
    sample()
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)

  return async (finish) => {
    if (finish) {
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      sample()
    }
    cancelAnimationFrame(frame)
    if (!finish) return []
    const problems = []
    for (const { name, missing, x, y } of anchors) {
      if (missing) problems.push(`${name} stopped matching one rendered element`)
      const moved = [
        [x, "horizontally"],
        [y, "vertically"],
      ]
        .filter(([distance]) => distance > tolerance)
        .map(([distance, axis]) => `${Number(distance.toFixed(3))}px ${axis}`)
      if (moved.length) problems.push(`${name} moved up to ${moved.join(" and ")}`)
    }
    return problems
  }
}
