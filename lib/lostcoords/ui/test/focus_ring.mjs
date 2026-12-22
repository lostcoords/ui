// Self-contained for Playwright's evaluate and the Ruby layout assertions. Check the
// actual focus path without moving focus, opening controls or scrolling the page.
export function focusRingProblems({
  target: selector,
  scope,
  allowEmpty,
  optional,
  walk,
  firefox,
} = {}) {
  if (walk) return startWalk()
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
  if (!active || active === document.body) return optional ? [] : ["No focused control"]
  function outlined(node) {
    const style = getComputedStyle(node)
    return (
      style.outlineStyle !== "none" &&
      Number.parseFloat(style.outlineWidth) > 0 &&
      style.outlineColor !== "rgba(0, 0, 0, 0)" &&
      style.clipPath !== "inset(50%)" &&
      node.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    )
  }
  return (
    inspect(active) ??
    (optional
      ? []
      : [
          name(active) +
            ": no rendered outline on " +
            (selector || "the control, its ancestors or labels"),
        ])
  )

  // Snapshot the expected stops, then check each real key press in the same document.
  // A JSHandle keeps DOM identity (including replacement nodes) without annotating the page.
  function startWalk() {
    const modal = document.activeElement?.closest(":modal")
    const root = scope ? document.querySelector(scope) : (modal ?? document.body)
    if (!root) throw new Error(`No tab walk scope matching ${scope}`)
    function expectedStops() {
      const controls = root.querySelectorAll(
        'a[href], button, input:not([type=hidden]), select, textarea, summary, [tabindex], [contenteditable=""], [contenteditable=true], iframe, audio[controls], video[controls]',
      )
      const remaining = new Set()
      const groups = new Map()
      for (const node of controls) {
        if (node.matches(":disabled") || node.closest("[inert]")) continue
        if (!node.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true }))
          continue
        if (node.closest("dialog:not([open]), [popover]:not(:popover-open)")) continue
        if (node.hasAttribute("tabindex") && node.tabIndex < 0) continue
        if (
          node.matches("summary") &&
          node !== node.parentElement.querySelector(":scope > summary")
        )
          continue
        if (node.type === "radio" && node.name) {
          const group = groups.get(node.form) ?? new Map()
          groups.set(node.form, group)
          if (group.has(node.name) && !node.checked) continue
          remaining.delete(group.get(node.name))
          group.set(node.name, node)
        }
        remaining.add(node)
      }
      return remaining
    }
    let remaining = expectedStops()
    if (!remaining.size) throw new Error(`No rendered Tab stops in ${scope || name(root)}`)

    // Start before the first control even when opening a dialog gave it autofocus.
    if (scope || modal || document.activeElement !== document.body) {
      const tabindex = root.getAttribute("tabindex")
      root.tabIndex = -1
      root.focus({ preventScroll: true })
      if (tabindex === null) root.removeAttribute("tabindex")
      else root.setAttribute("tabindex", tabindex)
    }
    const problems = []
    const seen = new Set()
    let previous
    // Native date and time inputs can take several presses on a single stop.
    let budget = remaining.size * 3 + 12
    return async () => {
      // A live region may replace a pending stop while Tab approaches it.
      if ([...remaining].some((stop) => !root.contains(stop))) {
        remaining = expectedStops()
        for (const stop of seen) remaining.delete(stop)
      }
      const node = document.activeElement
      if (node && node !== document.body && node !== document.documentElement) {
        if (seen.has(node) && node !== previous) {
          problems.push(`Tab comes back to ${describe(node)} after ${seen.size} stops`)
        } else if (!--budget) {
          problems.push(`Tab never leaves ${describe(node)}`)
        } else {
          if (node !== previous) {
            seen.add(node)
            remaining.delete(node)
            previous = node
            if (root.contains(node)) {
              let issues = inspect(node)
              // A delegated ring may be fading in. Wait only for transitions along
              // the focused path, without ending animations elsewhere on the page.
              if (!issues || issues.length) {
                const transitions = []
                for (let part = node; part; part = part.parentElement) {
                  for (const animation of part.getAnimations()) {
                    if (animation instanceof CSSTransition && animation.playState === "running")
                      transitions.push(animation.finished)
                  }
                }
                await Promise.allSettled(transitions)
                // A compositor scroll can still be placing the newly focused stop.
                await new Promise((resolve) =>
                  requestAnimationFrame(() => requestAnimationFrame(resolve)),
                )
                issues = inspect(node)
              }
              if (!issues) problems.push(`${describe(node)} has no rendered outline`)
              else for (const issue of issues) problems.push(`${describe(node)}: ${issue}`)
            }
          }
          // Headless Firefox keeps focus on the final control at the end of the page.
          if (remaining.size || !(scope || modal || firefox)) return null
        }
      }
      for (const missed of remaining) problems.push(`Tab did not reach ${describe(missed)}`)
      return problems
    }
  }

  function describe(node) {
    const text = (node.getAttribute("aria-label") || node.textContent || node.name || "")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 40)
    return `${name(node)} "${text}" in ${node.closest("section[id]")?.id ?? "the page"}`
  }

  function inspect(active) {
    let target = selector ? document.querySelector(selector) : active
    if (!selector) {
      while (target && !outlined(target)) target = target.parentElement
      target ??= [...(active.labels ?? [])].find(outlined)
      target ??= active.nextElementSibling
    }
    if (!target || !outlined(target) || !target.getClientRects().length) {
      return null
    }
    if (scope && !walk)
      target.scrollIntoView({ behavior: "instant", block: "nearest", inline: "nearest" })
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
    const middle = reach - Number.parseFloat(style.outlineWidth) / 2
    for (const [edge, x, y, dx, dy] of [
      ["left", box.left - middle, box.top, 0, box.height],
      ["right", box.right + middle, box.top, 0, box.height],
      ["top", box.left, box.top - middle, box.width, 0],
      ["bottom", box.left, box.bottom + middle, box.width, 0],
    ]) {
      for (const step of [0.5, 0.25, 0.75]) {
        const cover = obstruction(target, x + step * dx, y + step * dy)
        if (!cover) continue
        problems.push(
          `${name(active)} outline on ${name(target)} covered by ${name(cover)} at ${edge}`,
        )
        break
      }
    }
    return problems
  }

  // Outside the control's own hit box a point may fall on its backdrop (e.g. a
  // button floating over a photo). Compare positioned layers before calling it a cover.
  function above(node, target) {
    let parent = target.parentElement
    while (!parent.contains(node)) parent = parent.parentElement
    function layer(element) {
      let positioned = false
      let z = 0
      for (; element !== parent; element = element.parentElement) {
        if (element.matches(":modal, :popover-open")) return Infinity
        const css = getComputedStyle(element)
        if (css.position !== "static" || css.zIndex !== "auto") {
          positioned = true
          if (css.zIndex !== "auto") z = Number(css.zIndex)
        }
      }
      return positioned ? z : -0.5
    }
    const front = layer(node)
    const back = layer(target)
    if (front === -0.5 && !node.matches("button, input, select, textarea, a[href]")) return false
    return front === back
      ? target.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING
      : front > back
  }

  function obstruction(target, x, y) {
    for (const node of document.elementsFromPoint(x, y)) {
      if (target.contains(node) || node.contains(target)) return
      const css = getComputedStyle(node)
      if (
        css.backgroundImage === "none" &&
        css.backgroundColor === "rgba(0, 0, 0, 0)" &&
        !node.matches("img, video, canvas")
      )
        continue
      if (!node.checkVisibility({ opacityProperty: true })) continue
      // A transparent pseudo-element can extend the hit area outside the painted
      // background, as in the pointer path between a tooltip and its trigger.
      const painted = [...node.getClientRects()].some(
        (rect) => x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom,
      )
      if (!painted || !above(node, target)) continue
      return node
    }
  }
}

export async function assertFocusRing(page, { target, scope } = {}) {
  const problems = await page.evaluate(focusRingProblems, { target, scope })
  if (problems.length) throw new Error(`Focus ring on ${page.url()}:\n- ${problems.join("\n- ")}`)
}

export async function assertTabWalk(page, { scope } = {}) {
  const engine = page.context().browser()?.browserType().name()
  const walk = await page.evaluateHandle(focusRingProblems, {
    scope,
    walk: true,
    firefox: engine === "firefox",
  })
  try {
    for (;;) {
      await page.keyboard.press(engine === "webkit" ? "Alt+Tab" : "Tab")
      const problems = await walk.evaluate((step) => step())
      if (!problems) continue
      if (problems.length) throw new Error(`Tab walk on ${page.url()}:\n- ${problems.join("\n- ")}`)
      return
    }
  } finally {
    await walk.dispose()
  }
}
