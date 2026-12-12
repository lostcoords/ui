import { Turbo } from "@hotwired/turbo-rails"
import { topModalElement } from "lostcoords/ui/helpers/dismiss_stack"

// What a page does when its Turbo Streams over Action Cable fall silent. Action Cable reconnects by
// itself, but nothing replays what was broadcast while it was down, so the page would stay stale
// without saying so.
//
// - Once a <turbo-cable-stream-source> that was connected has lost its `connected` attribute for
//   more than 3 s, <html> carries data-lc-stream-disconnected, for an app that wants to show it.
//   The kit shows nothing itself: the offline toast covers the common case.
// - When every source is connected again after that, the kit calls Turbo.session.refresh() once. A
//   page with `turbo_refreshes_with method: :morph` keeps its scroll and focus; any other is
//   replaced as a visit to the page. A refresh that would get in the way (a modal dialog or an open
//   dialog or popover, or the focused field) waits for it to end, as helpers/poll does.
//
// `import "lostcoords/ui"` loads this once the page has a stream source and calls watchStreams;
// calling it again does nothing.

const SOURCE = "turbo-cable-stream-source"
const FLAG = "data-lc-stream-disconnected"
const GRACE = 3000
const WAIT = 1000
const EDITING = "input, textarea, select, [contenteditable]:not([contenteditable='false'])"

// The sources that were connected and aren't now, and those that ever were.
const lost = new Set()
const seen = new WeakSet()
let started = false
let flagTimer = null
let refreshTimer = null
let flagged = false

export function watchStreams() {
  if (started) return
  started = true
  new MutationObserver(look).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["connected"],
    subtree: true,
  })
  document.addEventListener("turbo:load", look)
  look()
}

function look() {
  for (const source of document.querySelectorAll(SOURCE)) {
    if (source.hasAttribute("connected")) {
      seen.add(source)
      lost.delete(source)
    } else if (seen.has(source)) lost.add(source)
  }
  for (const source of lost) if (!source.isConnected) lost.delete(source)

  if (lost.size) {
    clearTimeout(refreshTimer)
    flagTimer ??= setTimeout(flag, GRACE)
  } else {
    clearTimeout(flagTimer)
    flagTimer = null
    if (flagged) recovered()
  }
}

function flag() {
  flagged = true
  document.documentElement.setAttribute(FLAG, "")
}

function recovered() {
  flagged = false
  document.documentElement.removeAttribute(FLAG)
  refresh()
}

function refresh() {
  if (busy()) {
    refreshTimer = setTimeout(refresh, WAIT)
    return
  }
  Turbo.session.refresh(document.baseURI)
}

function busy() {
  if (topModalElement() || document.querySelector("dialog[open], :popover-open")) return true
  return document.activeElement?.matches(EDITING) ?? false
}
