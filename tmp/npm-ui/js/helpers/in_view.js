import { whenPresent } from "./arrival.js"
import { keepThroughMorph } from "./morph.js"
import { prefersReducedMotion } from "./viewport.js"


const SELECTOR = "[data-lc-in-view-watch]"
const OPTIONS = [
  "data-lc-in-view-threshold",
  "data-lc-in-view-margin",
  "data-lc-in-view-once",
  "data-lc-in-view-motion",
]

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
    const inView = isIntersecting && intersectionRatio >= threshold - 0.001
    if (inView === target.hasAttribute("data-lc-in-view")) continue
    target.toggleAttribute("data-lc-in-view", inView)
    if (inView && target.hasAttribute("data-lc-in-view-once")) unwatch(target)
    target.dispatchEvent(
      new CustomEvent(inView ? "lc-in-view:enter" : "lc-in-view:leave", { bubbles: true }),
    )
  }
}
