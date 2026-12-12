import { isTextEntry } from "./roving_focus.js"

const KEYBOARD = 150
const WATCH = 250

let watchers = 0
let timer = null

function reconcile() {
  const typing = isTextEntry(document.activeElement)
  const inset = window.innerHeight - (window.visualViewport?.height ?? window.innerHeight)
  mark(typing && inset > KEYBOARD)
}

function mark(open) {
  document.documentElement.toggleAttribute("data-lc-keyboard-open", open)
  if (open) timer ||= setInterval(reconcile, WATCH)
  else timer = clearInterval(timer)
}

function focused(event) {
  if (isTextEntry(event.target)) reconcile()
}

function blurred() {
  setTimeout(reconcile, 100)
}

export function watchKeyboard() {
  if (watchers++ === 0) {
    document.addEventListener("focusin", focused)
    document.addEventListener("focusout", blurred)
    window.visualViewport?.addEventListener("resize", reconcile)
  }
  reconcile()

  let released = false
  return () => {
    if (released) return
    released = true
    if (--watchers > 0) return
    document.removeEventListener("focusin", focused)
    document.removeEventListener("focusout", blurred)
    window.visualViewport?.removeEventListener("resize", reconcile)
    mark(false)
  }
}
