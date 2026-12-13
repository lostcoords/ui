// Turbo's half of stream_sync: a <turbo-cable-stream-source> is connected while it has the
// `connected` attribute Action Cable's subscription sets, and the page is refreshed with Turbo.
import { Turbo } from "@hotwired/turbo-rails"
import { connected, disconnected, useHost } from "lostcoords/ui/helpers/stream_sync"

const SOURCE = "turbo-cable-stream-source"

function look() {
  for (const source of document.querySelectorAll(SOURCE))
    (source.hasAttribute("connected") ? connected : disconnected)(source)
}

useHost({
  watch() {
    new MutationObserver(look).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["connected"],
      subtree: true,
    })
    document.addEventListener("turbo:load", look)
    look()
  },
  refresh: () => Turbo.session.refresh(document.baseURI),
})
