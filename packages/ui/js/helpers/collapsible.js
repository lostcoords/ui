import { keepThroughMorph } from "lostcoords/ui/helpers/morph"
import { prefersReducedMotion } from "lostcoords/ui/helpers/viewport"

// Every lc_collapsible on the page, now and later, through one click listener on the document: a
// collapsible carries no controller and costs nothing until its summary is pressed. It animates the
// <details> both ways and keeps what it reveals on screen. Only the reader's toggles go through here:
// programmatic opens (validation) already scroll to the field they care about. Durations live in
// collapsible.css. `import "lostcoords/ui"` loads this and calls delegateCollapsibles; calling it
// again does nothing.
// lc_collapsible, and lc_list_row's collapsible: row.
const COLLAPSIBLE = "details.lc-collapsible"

// Collapsibles that share a <details name> (lc_collapsible group:) are an accordion: opening one
// closes the other. The browser would close it at once, so the reader's open first takes the open
// one out of the group while it eases shut, then puts it back. Firefox before 130 has no
// <details name>: the same step serves it, and a toggle listener closes the rest when a script opens one.
const NATIVE_GROUPS =
  typeof HTMLDetailsElement === "undefined" || "name" in HTMLDetailsElement.prototype

// Where the panel's height can't ease to `auto` in CSS (Safari), ease the <details> itself between
// measured heights.
const easesHeightInCss = () => CSS.supports("interpolate-size: allow-keywords")

// Per <details>, only once it has been toggled: its pending close, height animation and the
// observer that follows it as it grows.
const collapsibles = new WeakMap()
let delegated = false

export function delegateCollapsibles() {
  if (delegated) return
  delegated = true

  document.addEventListener("click", (event) => {
    const details = event.target.closest?.("summary")?.parentElement
    if (details?.matches(COLLAPSIBLE)) toggle(details, event)
  })
  if (!NATIVE_GROUPS)
    document.addEventListener(
      "toggle",
      ({ target }) => {
        if (target.open && target.matches?.(`${COLLAPSIBLE}[name]`))
          closeGroup(target, { at: "once" })
      },
      true,
    )
}

function stateOf(details) {
  let state = collapsibles.get(details)
  if (!state) {
    // The server renders the state it knows. Once the reader has chosen, a refresh's morph leaves
    // their choice alone.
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

// Removing [open] hides the content at once, so play the exit ([data-closing]) while it's still
// open, then close.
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

// Closes the other open collapsibles in details's group: easing shut as the reader opens it, or at
// once after a script did.
function closeGroup(details, { at = "ease" } = {}) {
  const name = details.getAttribute("name") || collapsibles.get(details)?.group
  if (!name) return
  const open = document.querySelectorAll(`${COLLAPSIBLE}[name="${CSS.escape(name)}"][open]`)
  for (const other of open) {
    if (other === details) continue
    if (at === "once") {
      other.open = false
      continue
    }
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

// A browser without ::details-content reports no duration: close at once instead of throwing.
function transitionDurations(details) {
  return getComputedStyle(details, "::details-content")
    .transitionDuration.split(",")
    .map((duration) => parseFloat(duration) * 1000 || 0)
}

// Opening near the bottom of a scroller grows content off-screen, so the reader sees nothing
// happen. Scroll just enough to show it, never so far that the summary leaves the top.
function reveal(details, state) {
  stopFollowing(state)
  // A native toggle applies [open] after this handler; measure next frame.
  requestAnimationFrame(() => {
    if (!details.open) return

    const scroller = scrollParent(details)
    const distance = distanceToReveal(details, scroller)
    if (distance <= 0) return

    followGrowth(details, state, scroller, scroller.scrollTop + distance)
  })
}

// The scroller can only go as far as the panel has grown, so a single smooth scroll would stop
// short. Follow each frame of growth instead; the scroll then rides the panel's own easing.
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

// The content lays out at full size even while its height animates from 0, so its last child
// already marks where the open panel will end.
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
