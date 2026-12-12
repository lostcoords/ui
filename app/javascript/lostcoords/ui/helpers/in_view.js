import { whenPresent } from "lostcoords/ui/helpers/arrival"
import { keepThroughMorph } from "lostcoords/ui/helpers/morph"
import { prefersReducedMotion } from "lostcoords/ui/helpers/viewport"

// The in-view marker: every element with data-lc-in-view-watch, now and later, carries
// data-lc-in-view while it is on screen, for a reveal (lc_reveal, or a variant of your own) or media
// that plays only where someone can see it. The elements share one IntersectionObserver per
// threshold and margin, so a page of them costs no controller and no listener each.
//
//   data-lc-in-view-threshold  how much of the element must show, from 0 to 1 (0 by default)
//   data-lc-in-view-margin     grows or shrinks the screen, as a CSS margin ("0px 0px -10% 0px")
//   data-lc-in-view-once       keeps the mark once seen and stops watching
//   data-lc-in-view-motion     the mark is only for motion (a picture that plays on entering view):
//                              under reduced motion, the device's or the app's own
//                              (<html data-motion="reduced"> or "none"), the element isn't watched
//                              and never gets the mark, so it stays still
//
// The element dispatches lc-in-view:enter and lc-in-view:leave as the mark changes. The mark is a
// fact about the screen, the same under reduced motion: what moves on it is for the stylesheet to
// put behind motion-safe, as lc-reveal does, and a clip should check prefers-reduced-motion before
// it plays. A Turbo morph keeps the mark. `import "lostcoords/ui"` loads this and calls
// delegateInView; calling it again does nothing.

const SELECTOR = "[data-lc-in-view-watch]"
const OPTIONS = [
  "data-lc-in-view-threshold",
  "data-lc-in-view-margin",
  "data-lc-in-view-once",
  "data-lc-in-view-motion",
]

// One observer per threshold and margin; each element's settings, as the key of its observer.
const observers = new Map()
const watching = new WeakMap()
let delegated = false

export function delegateInView() {
  if (delegated) return
  delegated = true
  whenPresent(SELECTOR, ["data-lc-in-view-watch", ...OPTIONS], watch)
}

function watch(element) {
  if (element.hasAttribute("data-lc-in-view-motion") && prefersReducedMotion())
    return unwatch(element)
  const once = element.hasAttribute("data-lc-in-view-once")
  const { threshold, margin } = settings(element)
  const key = `${threshold}|${margin}|${once}`
  if (watching.get(element) === key) return
  unwatch(element)
  // A page Turbo restored from its cache keeps what it had already shown.
  if (once && element.hasAttribute("data-lc-in-view")) return
  watching.set(element, key)
  keepThroughMorph(element, ["data-lc-in-view"])
  observer(threshold, margin).observe(element)
}

function unwatch(element) {
  const key = watching.get(element)
  if (!key) return
  const [threshold, margin] = key.split("|")
  observers.get(`${threshold}|${margin}`)?.observer.unobserve(element)
  watching.delete(element)
}

// A threshold outside 0 to 1 or a margin IntersectionObserver refuses falls back to the default.
function settings(element) {
  const threshold = Number(element.dataset.lcInViewThreshold ?? 0)
  const margin = (element.dataset.lcInViewMargin ?? "").trim()
  return {
    threshold: threshold >= 0 && threshold <= 1 ? threshold : 0,
    margin: /^(-?\d*\.?\d+(px|%)\s*){1,4}$/.test(margin) ? margin : "0px",
  }
}

function observer(threshold, margin) {
  const key = `${threshold}|${margin}`
  let entry = observers.get(key)
  if (!entry) {
    entry = {
      observer: new IntersectionObserver((entries) => changed(entries, threshold), {
        threshold,
        rootMargin: margin,
      }),
    }
    observers.set(key, entry)
  }
  return entry.observer
}

function changed(entries, threshold) {
  for (const { target, isIntersecting, intersectionRatio } of entries) {
    if (!target.isConnected) {
      unwatch(target)
      continue
    }
    // isIntersecting holds for any part on screen; the threshold asks for a share of the element.
    const inView = isIntersecting && intersectionRatio >= threshold - 0.001
    if (inView === target.hasAttribute("data-lc-in-view")) continue
    target.toggleAttribute("data-lc-in-view", inView)
    if (inView && target.hasAttribute("data-lc-in-view-once")) unwatch(target)
    target.dispatchEvent(
      new CustomEvent(inView ? "lc-in-view:enter" : "lc-in-view:leave", { bubbles: true }),
    )
  }
}
