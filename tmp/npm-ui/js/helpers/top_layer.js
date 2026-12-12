
import { keepThroughMorph } from "./morph.js"

const EXITS_NATIVELY = CSS.supports("overlay", "auto")

const running = (element) =>
  element
    .getAnimations()
    .filter((animation) => !(window.ScrollTimeline && animation.timeline instanceof ScrollTimeline))

export const finished = (element) =>
  Promise.allSettled(running(element).map((animation) => animation.finished)).then(() => {})

const EXIT_SLACK = 50

function timeLeft(animation) {
  const { endTime } = animation.effect.getComputedTiming()
  return (endTime - (animation.currentTime ?? 0)) / Math.abs(animation.playbackRate || 1)
}

function exited(element) {
  const animations = running(element)
  const ended = Promise.allSettled(animations.map((animation) => animation.finished))
  const left = Math.max(0, ...animations.map(timeLeft))
  if (!Number.isFinite(left)) return ended.then(() => {})
  const timeUp = new Promise((resolve) => setTimeout(resolve, left + EXIT_SLACK))
  return Promise.race([ended, timeUp]).then(() => {})
}

const exits = new WeakMap()

export function afterExit(element, leave) {
  if (EXITS_NATIVELY) {
    leave()
    return exited(element)
  }

  const exit = {}
  exits.set(element, exit)
  element.setAttribute("data-closing", "")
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
