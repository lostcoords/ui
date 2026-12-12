// Overlays open in the browser's top layer, above every stacking context and overflow clip: a
// <dialog> shown modally, or an element with popover="manual". Open is dialog[open] or
// :popover-open; the stylesheet draws the closed pose and transitions between the two.

import { keepThroughMorph } from "lostcoords/ui/helpers/morph"

// Safari and Firefox can't transition `overlay`: an overlay leaves the top layer, and the screen,
// the moment it closes. There it stays open in its closed pose ([data-closing]) until that ends.
const EXITS_NATIVELY = CSS.supports("overlay", "auto")

// The transitions and animations running on element now. One driven by the scroll never ends, so
// it is left out.
const running = (element) =>
  element
    .getAnimations()
    .filter((animation) => !(window.ScrollTimeline && animation.timeline instanceof ScrollTimeline))

// Settles once every transition and animation running on element now has ended.
export const finished = (element) =>
  Promise.allSettled(running(element).map((animation) => animation.finished)).then(() => {})

// An exit's end can come a little after its time on the clock, in the frame that draws it.
const EXIT_SLACK = 50

// How long an animation has left to play, by the clock.
function timeLeft(animation) {
  const { endTime } = animation.effect.getComputedTiming()
  return (endTime - (animation.currentTime ?? 0)) / Math.abs(animation.playbackRate || 1)
}

// Settles once element's exit has ended, or once its time has passed if it hasn't. A transition
// starts and ends only in a frame, and a browser can go seconds without one (a tab in the
// background, Linux WebKit at times): an overlay waiting on that would stay open over the page.
function exited(element) {
  const animations = running(element)
  const ended = Promise.allSettled(animations.map((animation) => animation.finished))
  const left = Math.max(0, ...animations.map(timeLeft))
  if (!Number.isFinite(left)) return ended.then(() => {})
  const timeUp = new Promise((resolve) => setTimeout(resolve, left + EXIT_SLACK))
  return Promise.race([ended, timeUp]).then(() => {})
}

// Each overlay's exit playing now, so one called off can't end the next one early.
const exits = new WeakMap()

// Plays element's exit and settles once it has left the top layer. leave takes it out: hidePopover
// or close. An overlay opened again meanwhile removes [data-closing], which calls the exit off.
export function afterExit(element, leave) {
  if (EXITS_NATIVELY) {
    leave()
    return exited(element)
  }

  const exit = {}
  exits.set(element, exit)
  element.setAttribute("data-closing", "")
  // A refresh that morphs the page mid-exit would take the mark away, and the overlay would stay.
  const release = keepThroughMorph(element, ["data-closing"])
  return exited(element).then(() => {
    release()
    if (exits.get(element) !== exit) return
    exits.delete(element)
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
