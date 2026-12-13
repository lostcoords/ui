import { topModalElement } from "lostcoords/ui/helpers/dismiss_stack"

// What a page does when its streams fall silent: Turbo Streams over Action Cable, or htmx's SSE
// extension (hx-sse). The connection reconnects by itself, but nothing replays what was sent while
// it was down, so the page would stay stale without saying so.
//
// - Once a stream source that was connected has been down for more than 3 s, <html> carries
//   data-lc-stream-disconnected, for an app that wants to show it. The kit shows nothing itself: the
//   offline toast covers the common case.
// - When every source is connected again after that, the kit refreshes the page once: Turbo's
//   Turbo.session.refresh() keeps scroll and focus on a page with `turbo_refreshes_with method:
//   :morph` and replaces any other as a visit to the page. A host with no refresh of its own
//   (htmx) leaves it to the page, whose hx-trigger on htmx:sse:after:connection fetches again at
//   each connection. A refresh that would get in the way (a modal dialog or an open dialog or
//   popover, or the focused field) waits for it to end, as helpers/poll does.
//
// The host's half (helpers/hosts/<host>/stream_sync) says what a source is and how it connects:
// watch() starts it hearing the sources, and it reports connected(source) and lost(source), and
// forgotten(source) once one has left for good. `import "lostcoords/ui"` loads this once the page
// has a stream source and calls watchStreams; calling it again does nothing.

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
const driver = { watch() {}, refresh: null }

// What the host does: watch() begins hearing its sources, refresh() brings the page up to date, if
// the host has a way to.
export function useHost({ watch, refresh }) {
  driver.watch = watch
  driver.refresh = refresh ?? null
}

export function connected(source) {
  seen.add(source)
  lost.delete(source)
  look()
}

export function disconnected(source) {
  if (seen.has(source)) lost.add(source)
  look()
}

export function forgotten(source) {
  lost.delete(source)
  look()
}

export function watchStreams() {
  if (started) return
  started = true
  driver.watch()
}

function look() {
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
  driver.refresh?.()
}

function busy() {
  if (topModalElement() || document.querySelector("dialog[open], :popover-open")) return true
  return document.activeElement?.matches(EDITING) ?? false
}
