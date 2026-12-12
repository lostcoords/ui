import { keepThroughMorph } from "./morph.js"
import { prefersReducedMotion } from "./viewport.js"

const COLLAPSIBLE = "details.lc-collapsible"


const easesHeightInCss = () => CSS.supports("interpolate-size: allow-keywords")

const collapsibles = new WeakMap()
let delegated = false

export function delegateCollapsibles() {
  if (delegated) return
  delegated = true

  document.addEventListener("click", (event) => {
    const details = event.target.closest?.("summary")?.parentElement
    if (details?.matches(COLLAPSIBLE)) toggle(details, event)
  })
}

function stateOf(details) {
  let state = collapsibles.get(details)
  if (!state) {
    keepThroughMorph(details, ["open", "data-closing"])
    state = {
      closing: null,
      height: null,
      follower: null,
      following: null,
      group: null,
      releaseGroup: null,
    }
    collapsibles.set(details, state)
  }
  return state
}

function toggle(details, event) {
  const state = stateOf(details)
  if (details.hasAttribute("data-closing")) {
    event.preventDefault()
    closeGroup(details)
    stopClosing(details, state)
  } else if (details.open) {
    event.preventDefault()
    close(details, state)
  } else {
    closeGroup(details)
    if (!easesHeightInCss()) {
      event.preventDefault()
      openWithHeight(details, state)
    }
    reveal(details, state)
  }
}

function openWithHeight(details, state) {
  const from = details.offsetHeight
  const duration = transitionDurations(details)[0]
  details.open = true
  const animation = animateHeight(
    details,
    state,
    from,
    details.offsetHeight,
    duration,
    "--lc-ease-standard",
  )
  animation.finished.then(
    () => animation.cancel(),
    () => {},
  )
}

function close(details, state) {
  stopFollowing(state)
  details.toggleAttribute("data-closing", true)
  const duration = Math.max(...transitionDurations(details))
  if (!easesHeightInCss())
    animateHeight(
      details,
      state,
      details.offsetHeight,
      closedHeight(details),
      duration,
      "--lc-ease-accelerate",
    )
  state.closing = setTimeout(() => {
    details.open = false
    stopClosing(details, state)
  }, duration)
}

function stopClosing(details, state) {
  clearTimeout(state.closing)
  details.removeAttribute("data-closing")
  state.height?.cancel()
  rejoinGroup(details, state)
}

function closeGroup(details) {
  const name = details.getAttribute("name") || collapsibles.get(details)?.group
  if (!name) return
  const open = document.querySelectorAll(`${COLLAPSIBLE}[name="${CSS.escape(name)}"][open]`)
  for (const other of open) {
    if (other === details) continue
    const state = stateOf(other)
    state.group = name
    state.releaseGroup = keepThroughMorph(other, ["name"])
    other.removeAttribute("name")
    close(other, state)
  }
}

function rejoinGroup(details, state) {
  if (!state.group) return
  details.setAttribute("name", state.group)
  state.releaseGroup()
  state.group = state.releaseGroup = null
}

function animateHeight(details, state, from, to, duration, easingProperty) {
  state.height?.cancel()
  const easing = getComputedStyle(details).getPropertyValue(easingProperty).trim() || "ease-out"
  state.height = details.animate(
    { height: [`${from}px`, `${to}px`], overflow: ["clip", "clip"] },
    { duration, easing, fill: "forwards" },
  )
  return state.height
}

function closedHeight(details) {
  const style = getComputedStyle(details)
  const chrome = ["paddingTop", "paddingBottom", "borderTopWidth", "borderBottomWidth"].reduce(
    (sum, property) => sum + parseFloat(style[property]),
    0,
  )
  return details.querySelector(":scope > summary").offsetHeight + chrome
}

function transitionDurations(details) {
  return getComputedStyle(details, "::details-content")
    .transitionDuration.split(",")
    .map((duration) => parseFloat(duration) * 1000 || 0)
}

function reveal(details, state) {
  stopFollowing(state)
  requestAnimationFrame(() => {
    if (!details.open) return

    const scroller = scrollParent(details)
    const distance = distanceToReveal(details, scroller)
    if (distance <= 0) return

    followGrowth(details, state, scroller, scroller.scrollTop + distance)
  })
}

function followGrowth(details, state, scroller, target) {
  if (scroller.scrollHeight - scroller.clientHeight >= target) {
    scroller.scrollTo({ top: target, behavior: prefersReducedMotion() ? "instant" : "smooth" })
    return
  }

  state.follower = new ResizeObserver(() => {
    const reachable = scroller.scrollHeight - scroller.clientHeight
    scroller.scrollTo({ top: Math.min(reachable, target), behavior: "instant" })
    if (reachable >= target) stopFollowing(state)
  })
  state.follower.observe(details)
  state.following = setTimeout(() => stopFollowing(state), 800)
}

function stopFollowing(state) {
  state.follower?.disconnect()
  state.follower = null
  clearTimeout(state.following)
}

function distanceToReveal(details, scroller) {
  const content = details.querySelector(":scope > :last-child")
  const style = getComputedStyle(scroller)
  const view =
    scroller === document.scrollingElement
      ? { top: 0, bottom: window.innerHeight }
      : scroller.getBoundingClientRect()
  const visibleTop = view.top + (parseFloat(style.scrollPaddingBlockStart) || 0)
  const visibleBottom = view.bottom - (parseFloat(style.scrollPaddingBlockEnd) || 0)

  const overflow = content.getBoundingClientRect().bottom + 12 - visibleBottom
  const room = details.getBoundingClientRect().top - visibleTop
  return Math.min(overflow, room)
}

function scrollParent(details) {
  for (let node = details.parentElement; node; node = node.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(node).overflowY)) return node
  }
  return document.scrollingElement
}
