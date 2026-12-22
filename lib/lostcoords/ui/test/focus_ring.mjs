// Self-contained for Playwright's evaluate and the Ruby layout assertions. Check the
// actual focus path without moving focus, opening controls or scrolling the page.
export function focusRingProblems({ target: selector, scope, allowEmpty } = {}) {
  // A sweep changes focus and scroll position. Run it on a fresh screen, after keyboard input.
  if (scope) {
    const problems = []
    let checked = 0
    for (const node of document.querySelectorAll(
      `:is(${scope}) :is(a[href],button,input,select,textarea,summary,[tabindex],[contenteditable])`,
    )) {
      if (!node.getClientRects().length || node.closest("[inert]")) continue
      node.focus({ preventScroll: true })
      if (document.activeElement !== node) continue
      const result = inspect(node)
      if (!result) continue
      checked++
      const container = node.parentElement?.closest("[id]")
      for (const message of result)
        problems.push(container ? `#${container.id} ${message}` : message)
    }
    return checked || allowEmpty ? problems : [`No rendered focus outlines in ${scope}`]
  }
  const active = document.activeElement
  function name(node) {
    return node.id
      ? `#${node.id}`
      : node.dataset.slot
        ? `[data-slot="${node.dataset.slot}"]`
        : node.localName
  }
  if (!active || active === document.body) return ["No focused control"]
  function outlined(node) {
    const style = getComputedStyle(node)
    return style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) > 0
  }
  return (
    inspect(active) ?? [
      name(active) +
        ": no rendered outline on " +
        (selector || "the control, its ancestors or labels"),
    ]
  )

  function inspect(active) {
    let target = selector ? document.querySelector(selector) : active
    if (!selector) {
      while (target && !outlined(target)) target = target.parentElement
      target ??= [...(active.labels ?? [])].find(outlined)
    }
    if (!target || !outlined(target) || !target.getClientRects().length) {
      return null
    }
    if (scope) target.scrollIntoView({ behavior: "instant", block: "nearest", inline: "nearest" })
    const style = getComputedStyle(target)
    const reach = Number.parseFloat(style.outlineWidth) + Number.parseFloat(style.outlineOffset)
    const box = target.getBoundingClientRect()
    const problems = []
    for (let node = target.parentElement; node; node = node.parentElement) {
      const css = getComputedStyle(node)
      if (
        css.display !== "contents" &&
        (css.overflowX !== "visible" || css.overflowY !== "visible" || css.maskImage !== "none")
      ) {
        const rect = node.getBoundingClientRect()
        const left = rect.left + node.clientLeft
        const top = rect.top + node.clientTop
        const gaps = {
          left: box.left - left,
          right: left + node.clientWidth - box.right,
          top: box.top - top,
          bottom: top + node.clientHeight - box.bottom,
        }
        for (const [edge, gap] of Object.entries(gaps)) {
          const overflow = edge === "left" || edge === "right" ? css.overflowX : css.overflowY
          if (overflow === "visible" && css.maskImage === "none") continue
          const extra = overflow === "clip" ? Number.parseFloat(css.overflowClipMargin) || 0 : 0
          if (reach - gap - extra > 0.5) {
            problems.push(
              `${name(active)} outline on ${name(target)} clipped by ${name(node)} at ${edge} by ${(reach - gap - extra).toFixed(1)}px`,
            )
          }
        }
      }
      // The top layer escapes the clipping ancestors of its opener.
      if (node.matches(":modal, :popover-open")) break
    }
    return problems
  }
}

export async function assertFocusRing(page, { target, scope } = {}) {
  const problems = await page.evaluate(focusRingProblems, { target, scope })
  if (problems.length) throw new Error(`Focus ring on ${page.url()}:\n- ${problems.join("\n- ")}`)
}
