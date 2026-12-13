// A breakpoint's width is the --breakpoint-* token the CSS's sm:, md:, lg:, xl: and 2xl: variants use
// (theme.css), read when asked, so the two agree and a host's own breakpoint reaches a script. Tailwind's
// own values stand in before the stylesheet is there.
const BREAKPOINTS = { sm: "40rem", md: "48rem", lg: "64rem", xl: "80rem", "2xl": "96rem" }

function breakpointWidth(name) {
  const fallback = BREAKPOINTS[name]
  if (!fallback) throw new Error(`Unknown breakpoint "${name}"; use ${Object.keys(BREAKPOINTS)}`)
  const token =
    globalThis.document &&
    getComputedStyle(document.documentElement).getPropertyValue(`--breakpoint-${name}`)
  return token?.trim() || fallback
}

// The query for the viewport from a breakpoint up, as the CSS's `md:` reads: atLeast("xl") is
// "(width >= 80rem)". For a script that has to agree with a variant, in place of a width of its own.
export function atLeast(name) {
  return `(width >= ${breakpointWidth(name)})`
}

export function isAtLeast(name) {
  return window.matchMedia(atLeast(name)).matches
}

// The phone layout: below the sm breakpoint, where a dialog is a sheet.
export const PHONE_QUERY = `(width < ${breakpointWidth("sm")})`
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
/**
 * @param {string} name
 * @param {HTMLElement} [element]
 * @returns {string | number}
 */
export function motionToken(name, element = document.documentElement) {
  const value = getComputedStyle(element).getPropertyValue(name).trim()
  if (!name.includes("-duration-")) return value
  return value.endsWith("ms") ? Number.parseFloat(value) : Number.parseFloat(value) * 1000
}
