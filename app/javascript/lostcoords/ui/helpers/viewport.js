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

// The device's request, or the app's own setting on <html data-motion="reduced"> or "none", as
// the stylesheet's motion-reduce variant reads them.
export function prefersReducedMotion() {
  const motion = document.documentElement.dataset.motion
  return (
    motion === "none" || motion === "reduced" || window.matchMedia(REDUCED_MOTION_QUERY).matches
  )
}

// A motion token's value as an animate() option: a duration token (--lc-duration-sheet) in
// milliseconds, so an app's retuned token and html[data-motion="none"] reach a script's animation,
// and an easing token (--lc-ease-out-expo) as its curve.
export function motionToken(name, element = document.documentElement) {
  const value = getComputedStyle(element).getPropertyValue(name).trim()
  if (!name.includes("-duration-")) return value
  return value.endsWith("ms") ? Number.parseFloat(value) : Number.parseFloat(value) * 1000
}
