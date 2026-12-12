import { isSheetViewport } from "./viewport.js"


const queries = new Map()

function below(breakpoint) {
  if (!queries.has(breakpoint)) {
    const width = getComputedStyle(document.documentElement)
      .getPropertyValue(`--breakpoint-${breakpoint}`)
      .trim()
    queries.set(breakpoint, window.matchMedia(`(width < ${width})`))
  }
  return queries.get(breakpoint)
}

export function isDrawnAsSheet(element) {
  const breakpoint = element.className.match(/\blc-snap-sheet--until-(sm|md|lg)\b/)?.[1]
  if (breakpoint) return below(breakpoint).matches
  return element.classList.contains("lc-snap-sheet") || isSheetViewport()
}

export function restingHeight(element) {
  const probe = document.createElement("div")
  probe.style.cssText =
    "position: absolute; visibility: hidden; --_lc-snap-sheet-rest: inherit; block-size: var(--_lc-snap-sheet-rest, 0px)"
  element.append(probe)
  const height = probe.getBoundingClientRect().height
  probe.remove()
  return height
}

export function settleSheet(element, rest, { from } = {}) {
  const detail = { snap: rest, from: Array.isArray(from) ? from.join(" ") : from }
  element.dispatchEvent(new CustomEvent("lc-snap-sheet:settle", { detail }))
  return element.dataset.snap === rest
}
