// A synchronous snapshot shared by Playwright and Capybara. No scrolling or focus changes.
export function screenLayoutProblems({
  scope,
  touch = matchMedia("(pointer: coarse)").matches,
  documentWidth = !scope,
} = {}) {
  const modal = document.querySelector(":modal")
  const panels = scope ? [...document.querySelectorAll(scope)] : [modal ?? document.body]
  if (!panels.length) return [`No screen region matches ${scope}`]
  const visible = (element) =>
    !element.closest("[inert]") &&
    element.checkVisibility({ visibilityProperty: true, opacityProperty: true })
  const elements = [
    ...new Set(panels.flatMap((panel) => [panel, ...panel.querySelectorAll("*")])),
  ].filter(visible)
  const name = (element) =>
    element.id
      ? `#${element.id}`
      : `${element.localName}${element.dataset.slot ? `[data-slot=${element.dataset.slot}]` : ""} in ${element.closest("[id]")?.id ?? "the page"}`
  function touchTargets() {
    // Buttons and icon buttons, link-buttons, toggles, and the choice rows: checkboxes, radios and
    // switches, which are hit anywhere on their label. A summary is a collapsible's button.
    const selector = [
      "button",
      "[role=button]",
      "summary",
      "a[data-slot=button]",
      "a[data-slot=icon-button]",
      "[data-slot=toggle]",
      "[data-slot=toggle-group-item]",
      "input[type=checkbox]",
      "input[type=radio]",
    ].join(", ")

    // The kit expects 44×44, or 24×24 with no other control
    // within 24px. A control is hit over its own box, its label's and its lc-target layer's, the
    // ::before that reaches past a small control on touch. Each comes back as
    // `tag[slot] "name" width×height`.
    const round = (n) => Math.round(n * 10) / 10
    const box = (element) => {
      // The selected custom emoji is a keyboard stop in the radio group.
      // Its visible, pressed picker button is the touch target for that value.
      if (element.matches("[data-slot=emoji-picker-custom]:checked")) {
        const trigger = element.nextElementSibling
        if (
          trigger?.matches("button[data-slot=picker-panel-trigger][aria-pressed=true]:enabled") &&
          !trigger.matches("[aria-disabled=true], [inert]") &&
          trigger.checkVisibility({ visibilityProperty: true })
        )
          element = trigger
      }
      const label = element.matches("input")
        ? (element.closest("label") ?? element.labels?.[0])
        : null
      const parts = [element, label].filter(Boolean)
      const boxes = parts.map((part) => part.getBoundingClientRect())
      for (const part of parts) {
        const layer = getComputedStyle(part, "::before")
        if (layer.content === "none" || layer.position !== "absolute") continue
        const own = part.getBoundingClientRect()
        const edges = getComputedStyle(part)
        const hit = {
          left: own.left + parseFloat(edges.borderLeftWidth) + parseFloat(layer.left),
          top: own.top + parseFloat(edges.borderTopWidth) + parseFloat(layer.top),
          right: own.right - parseFloat(edges.borderRightWidth) - parseFloat(layer.right),
          bottom: own.bottom - parseFloat(edges.borderBottomWidth) - parseFloat(layer.bottom),
        }
        if (!Object.values(hit).every(Number.isFinite)) continue
        // A pseudo-element cannot enlarge a target beyond a clipping frame.
        // Account for available scroll travel, including negative RTL offsets.
        const travel = { left: 0, right: 0, top: 0, bottom: 0 }
        for (const frame of frames(part)) {
          const style = getComputedStyle(frame)
          if (style.display === "contents") continue
          const rect = frame.getBoundingClientRect()
          if (style.overflowX !== "visible") {
            if (scrolls(frame)) {
              const room = frame.scrollWidth - frame.clientWidth
              const before = frame.scrollLeft + (style.direction === "rtl" ? room : 0)
              travel.left += before
              travel.right += room - before
            }
            const left = rect.left + frame.clientLeft
            hit.left = Math.max(hit.left, left - travel.left)
            hit.right = Math.min(hit.right, left + frame.clientWidth + travel.right)
          }
          if (style.overflowY !== "visible") {
            if (/auto|scroll/.test(style.overflowY)) {
              travel.top += frame.scrollTop
              travel.bottom += frame.scrollHeight - frame.clientHeight - frame.scrollTop
            }
            const top = rect.top + frame.clientTop
            hit.top = Math.max(hit.top, top - travel.top)
            hit.bottom = Math.min(hit.bottom, top + frame.clientHeight + travel.bottom)
          }
          if (frame.matches(":modal, :popover-open")) break
        }
        boxes.push(hit)
      }
      const left = Math.min(...boxes.map((b) => b.left))
      const top = Math.min(...boxes.map((b) => b.top))
      const right = Math.max(...boxes.map((b) => b.right))
      const bottom = Math.max(...boxes.map((b) => b.bottom))
      return { left, top, right, bottom, width: right - left, height: bottom - top }
    }
    const controls = elements
      .filter((node) => node.matches(selector))
      .filter(
        (element) =>
          !element.matches(":disabled, [aria-disabled=true]") &&
          !element.closest("[inert]") &&
          element.checkVisibility({ visibilityProperty: true }),
      )
      .map((element) => ({ element, box: box(element) }))
      .filter(({ box }) => box.width > 0 && box.height > 0)
    const apart = (a, b) =>
      b.left >= a.right + 24 ||
      b.right <= a.left - 24 ||
      b.top >= a.bottom + 24 ||
      b.bottom <= a.top - 24
    return controls
      .filter(({ element, box }) => {
        if (box.width >= 43.99 && box.height >= 43.99) return false
        if (box.width < 23.99 || box.height < 23.99) return true
        return !controls.every(
          (other) =>
            other.element === element ||
            other.element.contains(element) ||
            element.contains(other.element) ||
            apart(box, other.box),
        )
      })
      .map(({ element, box }) => {
        const kind = element.dataset.slot ?? element.getAttribute("role") ?? element.type ?? ""
        const name = (
          element.getAttribute("aria-label") ?? (element.labels?.[0] ?? element).textContent
        )
          .trim()
          .replace(/\s+/g, " ")
          .slice(0, 30)
        return `${element.localName}[${kind}] "${name}" ${round(box.width)}×${round(box.height)}`
      })
  }
  const root = document.documentElement
  const found = []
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
  if (documentWidth && root.scrollWidth > root.clientWidth) {
    found.push(`the document is ${root.scrollWidth}px wide in a ${root.clientWidth}px viewport`)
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
      found.push(
        `${name(element)} reaches ${Math.round(element.getBoundingClientRect().right)}px${element.checkVisibility({ visibilityProperty: true }) ? "" : " (hidden)"}`,
      )
  }
  const scrolls = (element) => /auto|scroll/.test(getComputedStyle(element).overflowX)
  const reachable = (element) =>
    element.tabIndex >= 0 ||
    [...element.querySelectorAll("a[href],button,input,select,textarea,summary,[tabindex]")].some(
      (child) => child.tabIndex >= 0 && !child.matches(":disabled") && visible(child),
    )
  const seen = new Set()
  for (const panel of panels) {
    const edge = panel.getBoundingClientRect()
    for (const element of panel.querySelectorAll("*")) {
      if (!visible(element)) continue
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
        found.push(
          `${name(element)} spans ${Math.round(box.left)} to ${Math.round(box.right)}, its panel ${Math.round(edge.left)} to ${Math.round(edge.right)}`,
        )
      else if (!reachable(scroller))
        found.push(
          `${name(scroller)} scrolls sideways with no tabindex, no label and nothing focusable inside`,
        )
    }
  }

  // Ellipses, explicit line clamps, text editors and visually hidden labels
  // are deliberate. Check clipped text, including labels wrapped in spans.
  const scrollers = new Map()
  for (const element of elements) {
    if (
      !(element instanceof HTMLElement) ||
      element.matches("input,textarea,select,option") ||
      element.clientWidth <= 1 ||
      element.clientHeight <= 1
    )
      continue
    const x = element.scrollWidth > element.clientWidth + 1
    const y = element.scrollHeight > element.clientHeight + 1
    if (!x && !y) continue
    const style = getComputedStyle(element)
    const clipped = (value) => value === "hidden" || value === "clip"
    if (
      ((x && clipped(style.overflowX)) || (y && clipped(style.overflowY))) &&
      style.textOverflow !== "ellipsis" &&
      !(Number.parseInt(style.webkitLineClamp, 10) > 0) &&
      style.clipPath === "none" &&
      !element.matches('[aria-hidden="true"]')
    ) {
      const box = element.getBoundingClientRect()
      const text = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
      const range = new Range()
      while (text.nextNode()) {
        const node = text.currentNode
        if (!node.textContent.trim() || !visible(node.parentElement)) continue
        // Expandable content is intentionally cropped until the user reveals it.
        if (
          node.parentElement.closest(
            '[data-truncated], .lc-snap-sheet[data-snap]:not([data-snap="full"]) [data-slot="snap-sheet-body"]',
          )
        )
          continue
        range.selectNodeContents(node)
        const bounds = range.getBoundingClientRect()
        if (
          (x &&
            clipped(style.overflowX) &&
            (bounds.right > box.right + 1 || bounds.left < box.left - 1)) ||
          (y &&
            clipped(style.overflowY) &&
            (bounds.bottom > box.bottom + 1 || bounds.top < box.top - 1))
        ) {
          found.push(`${name(element)} has clipped text`)
          break
        }
      }
    }
    for (const axis of ["X", "Y"]) {
      if (!(axis === "X" ? x : y) || !/auto|scroll/.test(style[`overflow${axis}`])) continue
      const parents = scrollers.get(axis) ?? new Set()
      const outer = frames(element).find((frame) => parents.has(frame))
      if (outer && !reachable(element))
        found.push(
          `${name(element)} is nested inside ${name(outer)} on the ${axis} axis with no keyboard access`,
        )
      parents.add(element)
      scrollers.set(axis, parents)
    }
  }
  return touch ? [...found, ...touchTargets()] : found
}

export async function assertScreenLayout(page, { scope, touch } = {}) {
  const problems = await page.evaluate(screenLayoutProblems, { scope, touch })
  if (problems.length)
    throw new Error(`Screen layout on ${page.url()}:\n- ${problems.join("\n- ")}`)
}
