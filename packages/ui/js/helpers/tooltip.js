import { registerDismissable } from "lostcoords/ui/helpers/dismiss_stack"
import { place } from "lostcoords/ui/helpers/place"
import { afterExit, hidePopover, showPopover } from "lostcoords/ui/helpers/top_layer"

// A pointer on its way from the trigger to the tooltip crosses the gap between them.
const CLOSE_DELAY = 100
const OFFSET = 8
const TOOLTIP = ".lc-tooltip"

// Per lc_tooltip wrapper, only once it has been hovered or focused: a pending close, the release
// of an open tooltip, and whether Escape hid it.
const tooltips = new WeakMap()
let hovers = null

// Every lc_tooltip on the page, now and later, through one set of listeners on the document: a
// tooltip costs nothing until a pointer hovers it or keyboard focus reaches it. It then shows in
// the top layer, beside its trigger, on hover (where there is a pointer that hovers) and on
// keyboard focus. The pointer can move onto the tooltip. Escape hides it before any menu or
// dialog around it, and it then stays hidden until the pointer leaves and focus moves on.
// `import "lostcoords/ui"` loads this and calls this; calling it again does nothing.
export function delegateTooltips() {
  if (hovers) return
  // Where the main pointer hovers. A tap makes a mouseover that no mouseout follows.
  hovers = matchMedia("(hover: hover)")

  const options = { capture: true }
  document.addEventListener("mouseover", pointerEnters, options)
  document.addEventListener("mouseout", pointerLeaves, options)
  document.addEventListener("focusin", focusEnters, options)
  document.addEventListener("focusout", focusLeaves, options)
}

// The tooltips around element, innermost first, as mouseenter and focusin would reach them.
function* around(element) {
  let wrapper = element?.closest?.(TOOLTIP)
  while (wrapper) {
    yield wrapper
    wrapper = wrapper.parentElement?.closest(TOOLTIP)
  }
}

function pointerEnters({ target, relatedTarget }) {
  for (const wrapper of around(target)) {
    if (wrapper.contains(relatedTarget)) break
    if (hovers.matches) show(wrapper)
  }
}

function pointerLeaves({ target, relatedTarget }) {
  for (const wrapper of around(target)) {
    if (wrapper.contains(relatedTarget)) break
    hide(wrapper)
  }
}

function focusEnters({ target }) {
  if (!target.matches?.(":focus-visible")) return
  for (const wrapper of around(target)) show(wrapper)
}

function focusLeaves({ target, relatedTarget }) {
  // Only a pointer crossing the gap needs a grace period. Leave the next focus ring clear.
  for (const wrapper of around(target)) {
    if (wrapper.contains(relatedTarget)) break
    hide(wrapper, true)
  }
}

function stateOf(wrapper) {
  let state = tooltips.get(wrapper)
  if (!state) tooltips.set(wrapper, (state = { closing: null, release: null, dismissed: false }))
  return state
}

function show(wrapper) {
  const state = stateOf(wrapper)
  clearTimeout(state.closing)
  if (state.release || state.dismissed) return

  const content = wrapper.querySelector(':scope > [data-slot="tooltip-content"]')
  if (!content) return

  showPopover(content)
  const releases = [
    place(content, wrapper, { offset: OFFSET }),
    registerDismissable({
      element: wrapper,
      close: () => dismiss(wrapper),
      // A cached page must not remember an Escape: the tooltip would stay hidden on the way back.
      leave: () => {
        state.dismissed = false
        close(wrapper, { immediate: true })
      },
      // A stream or a morph took it off the page while it was open.
      removed: () => close(wrapper, { immediate: true }),
    }),
  ]
  state.release = ({ immediate }) => {
    state.release = null
    for (const release of releases) release()
    if (immediate) hidePopover(content)
    else afterExit(content, () => hidePopover(content))
  }
}

// The pointer has left, or focus has: an Escape is forgotten, and the tooltip closes unless the
// pointer or focus is back within a moment.
function hide(wrapper, immediate = false) {
  if (shows(wrapper)) return

  const state = stateOf(wrapper)
  state.dismissed = false
  if (immediate) return close(wrapper, { immediate })
  clearTimeout(state.closing)
  state.closing = setTimeout(() => {
    if (!shows(wrapper)) close(wrapper)
  }, CLOSE_DELAY)
}

// The tooltip is in the top layer, where hovering it does not count as hovering its wrapper.
const shows = (wrapper) =>
  wrapper.isConnected &&
  (wrapper.matches(":hover") || Boolean(wrapper.querySelector(":hover, :focus-visible")))

function dismiss(wrapper) {
  stateOf(wrapper).dismissed = true
  close(wrapper, { immediate: true })
}

function close(wrapper, { immediate = false } = {}) {
  const state = tooltips.get(wrapper)
  if (!state) return
  clearTimeout(state.closing)
  state.release?.({ immediate })
}
