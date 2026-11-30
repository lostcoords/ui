// Overlays open in the browser's top layer, above every stacking context and overflow clip: a
// <dialog> shown modally, or an element with popover="manual". Open is dialog[open] or
// :popover-open; the stylesheet draws the closed pose and transitions between the two.

// Safari and Firefox can't transition `overlay`: an overlay leaves the top layer, and the screen,
// the moment it closes. There it stays open in its closed pose ([data-closing]) until that ends.
const EXITS_NATIVELY = CSS.supports("overlay", "auto")

// Settles once every transition and animation running on element now has ended.
export const finished = (element) =>
  Promise.allSettled(element.getAnimations().map((animation) => animation.finished)).then(() => {})

// Plays element's exit and settles once it has left the top layer. leave takes it out: hidePopover
// or close. An overlay opened again meanwhile removes [data-closing], which calls the exit off.
export function afterExit(element, leave) {
  if (EXITS_NATIVELY) {
    leave()
    return finished(element)
  }

  element.setAttribute("data-closing", "")
  return finished(element).then(() => {
    if (!element.hasAttribute("data-closing")) return
    element.removeAttribute("data-closing")
    leave()
  })
}

// showPopover and hidePopover throw when the element is disconnected or already in that state.
export function showPopover(element) {
  element.removeAttribute("data-closing")
  if (element.isConnected && !element.matches(":popover-open")) element.showPopover()
}

export function hidePopover(element) {
  element.removeAttribute("data-closing")
  if (element.isConnected && element.matches(":popover-open")) element.hidePopover()
}

export const isPopoverOpen = (element) =>
  element.matches(":popover-open") && !element.hasAttribute("data-closing")

// Until the sheet and the pickers move onto the picker panel.
export const supportsTopLayer = () => true
export const hideTopLayer = hidePopover
export function showTopLayer(element) {
  if (!element.hasAttribute("popover")) element.setAttribute("popover", "manual")
  showPopover(element)
  return true
}
