import { host } from "lostcoords/ui/helpers/host"
import { fetchBody, useHost } from "lostcoords/ui/helpers/remote_dialog"

useHost({
  load(url, frame, signal) {
    return fetchBody(
      url,
      frame,
      signal,
      {
        "HX-Request": "true",
        "HX-Target": frame.id,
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
