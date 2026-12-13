// htmx's half of stream_sync: an element with hx-sse:connect (htmx's SSE extension) is connected
// from the event that says its connection is open until its connection fails or the server ends it,
// and while the extension tries again. The page catches up by what it already has for it, an
// hx-trigger on htmx:sse:after:connection (the Errors guide shows one), so there is no refresh here.
import { connected, disconnected, forgotten, useHost } from "lostcoords/ui/helpers/stream_sync"

const on = (type, handler) => document.addEventListener(type, handler)

// What closes a source for good: it left the page, or the server asked (hx-sse:close). One whose
// stream simply ended stays down.
const GONE = new Set(["removed", "cancelled", "message", "cleanup"])

useHost({
  watch() {
    // The module loads once the page has a source, which has connected by then: the events came first.
    for (const source of document.querySelectorAll("[hx-sse\\:connect]")) connected(source)
    on("htmx:sse:after:connection", ({ target }) => connected(target))
    on("htmx:sse:error", ({ target }) => disconnected(target))
    // A try again is a connection that is not open yet, whichever way it ends.
    on("htmx:sse:before:connection", ({ target, detail }) => {
      if (detail.connection?.attempt > 0) disconnected(target)
    })
    on("htmx:sse:close", ({ target, detail }) =>
      (GONE.has(detail.reason) ? forgotten : disconnected)(target),
    )
  },
})
