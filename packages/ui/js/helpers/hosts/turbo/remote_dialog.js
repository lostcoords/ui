import { host } from "lostcoords/ui/helpers/host"
import { fetchBody, REMOTE_OPENER, useHost } from "lostcoords/ui/helpers/remote_dialog"

// Turbo's hover prefetch would ask for the full page before the shell asks for its frame.
document.addEventListener("turbo:before-prefetch", (event) => {
  if (event.target.matches?.(REMOTE_OPENER)) event.preventDefault()
})

useHost({
  load(url, frameId, signal) {
    return fetchBody(url, frameId, signal, { "Turbo-Frame": frameId }, "turbo-frame")
  },
  fill(frame, content) {
    host.leave({ target: frame, kind: "frame" })
    frame.replaceChildren(...content.childNodes)
    host.arrive({ target: frame, kind: "frame" })
  },
})
