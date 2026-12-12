import { whenPresent } from "lostcoords/ui/helpers/arrival"

// Every lc_button and lc_button_to with available_at: ("Resend in 30 s"), through one timer for the
// page. The server renders the moment the button can be pressed (data-lc-available-at, in
// milliseconds) and the state at that moment; this counts the seconds down in its waiting label
// (data-lc-waiting-label, "%{seconds}" for the seconds left, "%{time}" for them as m:ss) and, once
// the moment passes, removes aria-disabled, puts the content back from its <template> and says so
// in a polite status (data-lc-available-label). Only a wait that ran out is announced: a button already available
// when it arrives, or given an earlier moment, is enabled without a word. A later moment (a new
// data-lc-available-at) starts the wait again.
// `import "lostcoords/ui"` loads this and calls delegateCooldowns; calling it again does nothing.

const SELECTOR = "[data-lc-available-at]"

// The buttons still waiting, and the moment each was shown waiting for, announced when it runs out.
const waiting = new Set()
const shownWaiting = new WeakMap()
let timer = null
let delegated = false

export function delegateCooldowns() {
  if (delegated) return
  delegated = true
  whenPresent(SELECTOR, ["data-lc-available-at"], (button) => {
    waiting.add(button)
    tick()
  })
}

// The whole seconds left, as the label shows them, and how long until that number changes.
export function remaining(at, now) {
  const left = at - now
  if (!(left > 0)) return { seconds: 0, change: null }
  return { seconds: Math.ceil(left / 1000), change: left % 1000 || 1000 }
}

// The seconds left as a clock reads them: 0:45, 2:00, and 1:00:00 from an hour.
export function clock(seconds) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const rest = String(seconds % 60).padStart(2, "0")
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`
}

function tick() {
  clearTimeout(timer)
  timer = null
  const now = Date.now()
  let next = Infinity
  for (const button of waiting) {
    if (!button.isConnected) {
      waiting.delete(button)
      continue
    }
    const at = Number(button.dataset.lcAvailableAt)
    const { seconds, change } = remaining(at, now)
    if (seconds) {
      wait(button, seconds, at)
      next = Math.min(next, change)
    } else {
      waiting.delete(button)
      ready(button, shownWaiting.get(button) === at)
    }
  }
  if (waiting.size) timer = setTimeout(tick, next)
}

function wait(button, seconds, at) {
  let label = button.querySelector(':scope > [data-slot="button-wait"]')
  if (!label) {
    const content = document.createElement("template")
    content.dataset.slot = "button-ready"
    content.content.append(...button.childNodes)
    label = document.createElement("span")
    label.dataset.slot = "button-wait"
    button.append(label, content)
  }
  // A text node's new data lays the line out again but restyles nothing.
  const text = (button.dataset.lcWaitingLabel ?? "")
    .replaceAll("%{seconds}", seconds)
    .replaceAll("%{time}", clock(seconds))
  const node = label.firstChild
  if (node?.nodeType === Node.TEXT_NODE && !node.nextSibling) {
    if (node.data !== text) node.data = text
  } else label.textContent = text
  if (button.getAttribute("aria-disabled") !== "true") button.setAttribute("aria-disabled", "true")
  if (shownWaiting.get(button) !== at) {
    shownWaiting.set(button, at)
    status(button)
  }
}

function ready(button, ranOut) {
  const content = button.querySelector(':scope > template[data-slot="button-ready"]')
  if (content) button.replaceChildren(content.content)
  button.removeAttribute("aria-disabled")
  shownWaiting.delete(button)
  if (!ranOut) return
  const region = status(button)
  region.textContent = ""
  region.textContent = button.dataset.lcAvailableLabel ?? ""
}

// The polite status that says a button can be pressed: one on the page, or one in the modal dialog
// the button is in, since a modal hides the rest of the page from a screen reader. It is made while
// the button waits, so it is in place well before it speaks.
function status(button) {
  const host = button.closest("dialog") ?? document.body
  let region = host.querySelector(":scope > [data-lc-available-status]")
  if (!region) {
    region = document.createElement("div")
    region.className = "lc-sr-only"
    region.setAttribute("role", "status")
    region.setAttribute("data-lc-available-status", "")
    host.append(region)
  }
  return region
}
