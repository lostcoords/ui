import { whenPresent } from "./arrival.js"

const LONGEST_WAIT = 2000

const timers = new WeakMap()
let delegated = false

export function delegateToastHolds() {
  if (delegated) return
  delegated = true
  document.addEventListener("lc:leave", ({ detail: { incoming } }) => incoming && releaseAll())
  whenPresent("template[data-lc-toast-hold]", ["data-lc-toast-hold"], hold)
}

function hold(template) {
  if (timers.has(template)) return
  timers.set(
    template,
    setTimeout(() => release(template), LONGEST_WAIT),
  )
}

function releaseAll() {
  for (const template of document.querySelectorAll("template[data-lc-toast-hold]"))
    release(template)
}

function release(template) {
  clearTimeout(timers.get(template))
  timers.delete(template)
  if (template.isConnected) template.replaceWith(template.content)
}
