import { Turbo } from "@hotwired/turbo-rails"
import { host } from "../host.js"
import "./turbo/requests.js"

export const HALVES = ["autosubmit", "dialog_openers", "modal_frame", "optimistic", "unsaved", "upload_progress"]

const on = (type, handler) => document.addEventListener(type, handler)

on("turbo:before-cache", () => host.leave({ kind: "cache" }))
on("turbo:before-render", ({ detail: { newBody, renderMethod } }) =>
  host.leave({ kind: "render", incoming: newBody, renderMethod }),
)
on("turbo:before-frame-render", ({ target }) => host.leave({ target, kind: "frame" }))
on("turbo:before-morph-element", (event) => {
  const { target, detail } = event
  if (!host.watching(target)) return
  if (!host.leave({ target, kind: "morph", incoming: detail.newElement })) event.preventDefault()
})

on("turbo:visit", ({ detail }) => (host.action = detail.action))
on("turbo:load", () => host.arrive({ kind: "load" }))
on("turbo:render", () => host.arrive({ kind: "render" }))
on("turbo:morph", () => host.arrive({ kind: "morph" }))
on("turbo:frame-render", ({ target }) => host.arrive({ target, kind: "frame" }))

on("turbo:before-stream-render", (event) => {
  const render = event.detail.render
  event.detail.render = async (stream) => {
    await render(stream)
    host.arrive({ kind: "stream" })
  }
})

on("turbo:before-morph-attribute", (event) => {
  if (host.kept(event.target, event.detail.attributeName)) event.preventDefault()
})

host.use({
  visit: (url, options) => Turbo.visit(url, options),
  requestEvent: "turbo:before-fetch-request",
  address(url) {
    const location = new URL(url, document.baseURI)
    const { history, view } = Turbo.session
    history.replace(location, history.restorationIdentifier)
    view.lastRenderedLocation = location
  },
  adapters: Object.fromEntries(
    HALVES.map((name) => [
      `lostcoords/ui/helpers/${name}`,
      () => import(`lostcoords/ui/helpers/hosts/turbo/${name}`),
    ]),
  ),
})

Turbo.config.forms.confirm = (...args) =>
  import("../confirm.js").then(({ confirm }) => confirm(...args))
Turbo.StreamActions.lc_announce = function () {
  return import("../announce.js").then(({ announceStream }) =>
    announceStream.call(this),
  )
}
