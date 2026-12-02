// The phone layout: below the sm breakpoint, where a dialog is a sheet. The width is the
// --breakpoint-sm token the CSS's sm: and max-sm: variants use (theme.css), so the two agree.
const sm =
  globalThis.document &&
  getComputedStyle(document.documentElement).getPropertyValue("--breakpoint-sm").trim()
export const PHONE_QUERY = `(width < ${sm || "40rem"})`
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)"

export function isSheetViewport() {
  return window.matchMedia(PHONE_QUERY).matches
}

export function prefersReducedMotion() {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches
}
