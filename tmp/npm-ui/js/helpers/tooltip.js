import { registerDismissable } from "./dismiss_stack.js"
import { place } from "./place.js"
import { afterExit, hidePopover, showPopover } from "./top_layer.js"

const CLOSE_DELAY = 100
const OFFSET = 8
const TOOLTIP = ".lc-tooltip"

const tooltips = new WeakMap()
let hovers = null

export function delegateTooltips() {
  if (hovers) return
  hovers = matchMedia("(hover: hover)")

  const options = { capture: true }
  document.addEventListener("mouseover", pointerEnters, options)
  document.addEventListener("mouseout", pointerLeaves, options)
  document.addEventListener("focusin", focusEnters, options)
  document.addEventListener("focusout", focusLeaves, options)
}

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

function focusLeaves({ target }) {
  for (const wrapper of around(target)) hide(wrapper)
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
      leave: () => {
        state.dismissed = false
        close(wrapper, { immediate: true })
      },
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

function hide(wrapper) {
  if (shows(wrapper)) return

  const state = stateOf(wrapper)
  state.dismissed = false
  clearTimeout(state.closing)
  state.closing = setTimeout(() => {
    if (!shows(wrapper)) close(wrapper)
  }, CLOSE_DELAY)
}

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
