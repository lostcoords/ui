import { isSheetViewport } from "lostcoords/ui/helpers/viewport"

// lc_snap_sheet's layout, for the controller and for an app's own code around the sheet (a map's
// padding, a scroller that is the body below the breakpoint and the sheet above it).

const queries = new Map()

// One live query a breakpoint, with the width the CSS's max-* variants use (theme.css).
function below(breakpoint) {
  if (!queries.has(breakpoint)) {
    const width = getComputedStyle(document.documentElement)
      .getPropertyValue(`--breakpoint-${breakpoint}`)
      .trim()
    queries.set(breakpoint, window.matchMedia(`(width < ${width})`))
  }
  return queries.get(breakpoint)
}

// Whether element is drawn as a sheet at this width: below the breakpoint its
// lc-snap-sheet--until-<breakpoint> class names, or at every width without one. An element of
// the app's own without the lc-snap-sheet class is a sheet below sm, as in 0.22.
export function isDrawnAsSheet(element) {
  const breakpoint = element.className.match(/\blc-snap-sheet--until-(sm|md|lg)\b/)?.[1]
  if (breakpoint) return below(breakpoint).matches
  return element.classList.contains("lc-snap-sheet") || isSheetViewport()
}

// How much of the screen the sheet covers at its rest, even while it slides there: 0 where it
// isn't drawn as a sheet. The rest is in rem, dvh or calc(), so a probe inside the sheet measures
// it; the probe inherits it explicitly, as the rest doesn't inherit by itself.
export function restingHeight(element) {
  const probe = document.createElement("div")
  probe.style.cssText =
    "position: absolute; visibility: hidden; --_lc-snap-sheet-rest: inherit; block-size: var(--_lc-snap-sheet-rest, 0px)"
  element.append(probe)
  const height = probe.getBoundingClientRect().height
  probe.remove()
  return height
}
