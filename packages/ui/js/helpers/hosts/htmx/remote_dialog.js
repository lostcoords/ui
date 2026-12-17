import { host } from "lostcoords/ui/helpers/host"
import { fetchBody, useHost } from "lostcoords/ui/helpers/remote_dialog"

useHost({
  load(url, frameId, signal) {
    return fetchBody(
      url,
      frameId,
      signal,
      {
        "HX-Request": "true",
        "HX-Target": frameId,
        "HX-Current-URL": location.href,
      },
      "div",
    )
  },
  fill(frame, content) {
    frame.replaceChildren(...content.childNodes)
    globalThis.htmx.process(frame)
    host.arrive({ target: frame, kind: "frame" })
  },
})
