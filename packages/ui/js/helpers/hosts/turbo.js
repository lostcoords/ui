// Turbo's events as the host interface's signals (helpers/host.js), and what is Turbo's own:
// Turbo.visit for host.visit, its confirm, the lc_announce stream action and the Turbo half of each
// module that has one (helpers/hosts/turbo/*). Frame and morph events bubble to the document with
// the frame or morphed element as their target.
import { Turbo } from "@hotwired/turbo-rails"
import { host } from "lostcoords/ui/helpers/host"
import "lostcoords/ui/helpers/hosts/turbo/requests"

// The modules that have a Turbo half (helpers/hosts/turbo/<name>), loaded with the module.
// Lostcoords::Ui::Features reads this list, to preload the half with the module.
// biome-ignore format: Lostcoords::Ui::Features reads this list as JSON
export const HALVES = ["autosubmit", "dialog_openers", "lazy_frame", "modal_frame", "optimistic", "poll", "remote_dialog", "stream_sync", "unsaved", "upload_progress"]

const on = (type, handler) => document.addEventListener(type, handler)

on("turbo:before-cache", () => host.leave({ kind: "cache" }))
on("turbo:before-render", ({ detail: { newBody, renderMethod } }) =>
  host.leave({ kind: "render", incoming: newBody, renderMethod }),
)
// The frame arrives in the task that renders it, before the paint: Turbo's own turbo:frame-render
// comes after two repaints, a frame too late for what must be set with the new content.
on("turbo:before-frame-render", (event) => {
  const { target, detail } = event
  host.leave({ target, kind: "frame" })
  const render = detail.render
  detail.render = function (...args) {
    const result = render.apply(this, args)
    host.arrive({ target, kind: "frame" })
    return result
  }
})
// Turbo fires this for every element of a page morph: only an element a module watches
// (host.watch) leaves, and a listener that cancels its leave holds the element (list motion's rows).
on("turbo:before-morph-element", (event) => {
  const { target, detail } = event
  if (!host.watching(target)) return
  if (!host.leave({ target, kind: "morph", incoming: detail.newElement })) event.preventDefault()
})

// How the page arrived: the last visit's action ("advance", "replace", "restore"), so a module that
// starts later can tell a page brought back from history (features.js's arrivedBy).
// The link Turbo follows, which the visit it starts says asked for it.
let followed = null
on("turbo:click", ({ target }) => (followed = target))
on("turbo:visit", ({ detail: { url, action } }) => {
  host.action = action
  host.visiting({ url, action, source: followed })
  followed = null
})
on("turbo:load", () => host.arrive({ kind: "load" }))
on("turbo:render", ({ detail }) =>
  host.arrive({ kind: "render", renderMethod: detail.renderMethod }),
)
on("turbo:morph", () => host.arrive({ kind: "morph" }))

// A stream action rendered: wrapped so the arrival follows its render, as each module that waited
// for it did before.
on("turbo:before-stream-render", (event) => {
  const render = event.detail.render
  event.detail.render = async (stream) => {
    await render(stream)
    host.arrive({ kind: "stream" })
  }
})

// A morph keeps what host.keep names.
on("turbo:before-morph-attribute", (event) => {
  if (host.kept(event.target, event.detail.attributeName)) event.preventDefault()
})

host.use({
  visit: (url, options) => Turbo.visit(url, options),
  morph(element, counterpart) {
    if (!Turbo.morphElements)
      throw new Error("morphing an element needs Turbo 8.0.18 or newer, for Turbo.morphElements")
    Turbo.morphElements(element, counterpart)
  },
  requestEvent: "turbo:before-fetch-request",
  // Turbo takes the address for the page it has rendered, so a refresh morphs it.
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
  import("lostcoords/ui/helpers/confirm").then(({ confirm }) => confirm(...args))
Turbo.StreamActions.lc_announce = function () {
  return import("lostcoords/ui/helpers/announce").then(({ announceStream }) =>
    announceStream.call(this),
  )
}
