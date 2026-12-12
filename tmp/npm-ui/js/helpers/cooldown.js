import { whenPresent } from "./arrival.js"


const SELECTOR = "[data-lc-available-at]"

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

export function remaining(at, now) {
  const left = at - now
  if (!(left > 0)) return { seconds: 0, change: null }
  return { seconds: Math.ceil(left / 1000), change: left % 1000 || 1000 }
}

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
