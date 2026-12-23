/** Compare the shared frame of two pages across a full navigation or client-side visit. */
export async function assertSharedLayout(page, navigate, { anchors, tolerance = 1 } = {}) {
  const measure = (before) => page.evaluate(sharedLayout, { anchors, tolerance, before })
  const before = await measure()
  if (before.problems.length) throw new Error(before.problems.join("\n"))
  await navigate()
  const after = await measure(before)
  if (after.problems.length) throw new Error(after.problems.join("\n"))
}

// A full navigation destroys the execution context. Only plain data crosses the visit.
export async function sharedLayout({
  anchors = { ".lc-page > header": ["left", "right", "top"] },
  tolerance,
  before,
}) {
  const entries = Object.entries(anchors ?? {})
  if (!entries.length || Array.isArray(anchors) || typeof anchors !== "object") {
    throw new TypeError("anchors needs a CSS selector mapped to one or more edges")
  }
  if (!Number.isFinite(tolerance) || tolerance < 0) {
    throw new TypeError("tolerance must be a finite, nonnegative number of CSS pixels")
  }

  await document.fonts.ready
  const url = location.href
  const viewport = `${innerWidth}×${innerHeight}`
  const route = before ? `${before.url} → ${url}` : url
  const positions = new Map()
  const problems = []
  if (before && before.viewport !== viewport) {
    problems.push(`${route}: different viewports (${before.viewport} → ${viewport})`)
    return { problems }
  }

  for (const [selector, edges] of entries) {
    const allowed = ["left", "right", "top", "bottom"]
    if (!Array.isArray(edges) || !edges.length || edges.some((edge) => !allowed.includes(edge))) {
      throw new TypeError(`${selector} needs an array of edges from ${allowed.join(", ")}`)
    }
    const matches = document.querySelectorAll(selector)
    if (
      matches.length !== 1 ||
      !matches[0].checkVisibility({ visibilityProperty: true, opacityProperty: true })
    ) {
      problems.push(
        `${route}: expected one visible ${selector}, found ${matches.length === 1 ? "a hidden element" : matches.length}`,
      )
      continue
    }
    const rect = matches[0].getBoundingClientRect()
    positions.set(selector, rect.toJSON())
    for (const edge of edges) {
      const value = rect[edge]
      const previous = before?.positions[selector][edge]
      if (before && Math.abs(value - previous) > tolerance) {
        problems.push(
          `${route}: ${selector} ${edge} changed by ${value - previous}px (${previous}px → ${value}px, tolerance ${tolerance}px)`,
        )
      }
    }
  }
  return { url, viewport, positions: Object.fromEntries(positions), problems }
}
