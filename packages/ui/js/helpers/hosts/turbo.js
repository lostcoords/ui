// Turbo's events as the host interface's signals (helpers/host.js), and Turbo.visit for host.visit.
// Frame and morph events bubble to the document with the frame or morphed element as their target.
import { Turbo } from "@hotwired/turbo-rails"
import { host } from "lostcoords/ui/helpers/host"

const on = (type, handler) => document.addEventListener(type, handler)

for (const type of ["turbo:before-cache", "turbo:before-visit"]) on(type, () => host.leave())
on("turbo:before-render", ({ detail: { newBody } }) => host.leave({ incoming: newBody }))
for (const type of ["turbo:before-frame-render", "turbo:before-morph-element"])
  on(type, ({ target }) => host.leave({ target }))

on("turbo:load", () => host.arrive({ kind: "load" }))
on("turbo:morph", () => host.arrive({ kind: "morph" }))
for (const [type, kind] of [
  ["turbo:frame-render", "frame"],
  ["turbo:morph-element", "morph"],
])
  on(type, ({ target }) => host.arrive({ target, kind }))

// A morph keeps what host.keep names.
on("turbo:before-morph-attribute", (event) => {
  if (host.kept(event.target, event.detail.attributeName)) event.preventDefault()
})

host.use({ visit: (url, options) => Turbo.visit(url, options) })
