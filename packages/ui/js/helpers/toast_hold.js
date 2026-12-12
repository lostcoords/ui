import { whenPresent } from "lostcoords/ui/helpers/arrival"

// A toast rendered with after_refresh: true waits in <template data-lc-toast-hold>, so it shows as
// the page refresh the same response asks for renders, not a round trip before the change it
// names. Every template on the page is released by the next page render, or after
// LONGEST_WAIT if no refresh comes (it failed, or the response never asked for one). Released, the
// toast takes the template's place and connects its controller; it is permanent under its id, so
// the morph that follows keeps it. One listener serves every toast.
// `import "lostcoords/ui"` loads this and calls delegateToastHolds; calling it again does nothing.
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
