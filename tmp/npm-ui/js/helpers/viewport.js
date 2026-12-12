const sm =
  globalThis.document &&
  getComputedStyle(document.documentElement).getPropertyValue("--breakpoint-sm").trim()
export const PHONE_QUERY = `(width < ${sm || "40rem"})`
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)"

export function isSheetViewport() {
  return window.matchMedia(PHONE_QUERY).matches
}

export function prefersReducedMotion() {
  const motion = document.documentElement.dataset.motion
  return (
    motion === "none" || motion === "reduced" || window.matchMedia(REDUCED_MOTION_QUERY).matches
  )
}

export function motionToken(name, element = document.documentElement) {
  const value = getComputedStyle(element).getPropertyValue(name).trim()
  if (!name.includes("-duration-")) return value
  return value.endsWith("ms") ? Number.parseFloat(value) : Number.parseFloat(value) * 1000
}
