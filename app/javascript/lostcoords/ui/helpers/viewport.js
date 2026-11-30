// Below the sm breakpoint a dialog is a sheet, as the phone variant in utilities.css says.
export const PHONE_QUERY = "(width < 40rem)"
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)"

export function isSheetViewport() {
  return window.matchMedia(PHONE_QUERY).matches
}

export function prefersReducedMotion() {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches
}
