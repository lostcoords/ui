import { topModalElement } from "lostcoords/ui/helpers/dismiss_stack"

const DELAY = 100
const POLITENESS = ["polite", "assertive"]
const last = {}

// A live region is only reliable if it is already on the page when its text changes, stays put
// and is never hidden. So the kit speaks through two hidden nodes of its own, one polite and one
// assertive, which a refresh's morph leaves alone; lc_toast_region adds them as it connects, and
// the first announcement does on a page without one.
export function liveNode(politeness) {
  const id = `lc-toast-live-${politeness}`
  let node = document.getElementById(id)
  if (!node) {
    node = Object.assign(document.createElement("div"), { id, className: "lc-sr-only" })
    node.setAttribute("aria-live", politeness)
    node.setAttribute("aria-atomic", "true")
    node.setAttribute("data-turbo-permanent", "")
    node.setAttribute("hx-preserve", "")
  }
  // A modal dialog makes the rest of the page inert, live regions included, and so does one still
  // open for its exit (Safari, Firefox) until it closes.
  const parent = topModalElement({ inert: true }) ?? document.body
  if (node.parentElement !== parent) parent.append(node)
  return node
}

// Says text to screen readers, assertively or politely (the default). The node empties first and
// takes the text a moment later, so the same message twice is read twice; a repeat also differs by
// a trailing no-break space, for a reader that compares the text it last read.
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

// Turbo.StreamActions.lc_announce: <turbo-stream action="lc_announce" politeness="assertive">
// with the message as its template's text, which turbo_stream.lc_announce renders.
export function announceStream() {
  announce(this.templateContent.textContent, this.getAttribute("politeness") ?? "polite")
}
