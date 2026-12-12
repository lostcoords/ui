import { topModalElement } from "./dismiss_stack.js"

const DELAY = 100
const POLITENESS = ["polite", "assertive"]
const last = {}

export function liveNode(politeness) {
  const id = `lc-toast-live-${politeness}`
  let node = document.getElementById(id)
  if (!node) {
    node = Object.assign(document.createElement("div"), { id, className: "lc-sr-only" })
    node.setAttribute("aria-live", politeness)
    node.setAttribute("aria-atomic", "true")
    node.setAttribute("data-turbo-permanent", "")
  }
  const parent = topModalElement({ inert: true }) ?? document.body
  if (node.parentElement !== parent) parent.append(node)
  return node
}

export function announce(text, politeness = "polite") {
  const message = String(text ?? "").trim()
  if (!message) return
  const level = POLITENESS.includes(politeness) ? politeness : "polite"
  liveNode(level)
  setTimeout(() => {
    const node = liveNode(level)
    node.textContent = ""
    requestAnimationFrame(() => {
      last[level] = last[level] === message ? `${message}\u00A0` : message
      node.textContent = last[level]
    })
  }, DELAY)
}

export function announceStream() {
  announce(this.templateContent.textContent, this.getAttribute("politeness") ?? "polite")
}
