// htmx's half of unsaved: the questions a person is asked before htmx leaves the page, and the form
// requests htmx reports. The dirty and draft core is helpers/unsaved, which asks before the page
// unloads (beforeunload) on its own.
//
// - A request that swaps the whole page (a boosted link, a visit through host.visit) is held at
//   htmx:config:request while a form is dirty, and sent again if the person says Leave.
// - Back and Forward: htmx answers a traversal by fetching the page (htmx:before:history:restore),
//   once the address has changed. The entries htmx pushes carry an index of the kit's own in
//   history.state, so the guard knows which way the person stepped: it holds the restore, steps
//   the history back to the page shown (that step's restore is held too), and asks; Leave takes the
//   same step again.
import { onSubmission } from "lostcoords/ui/helpers/hosts/htmx/submissions"
import { askToLeave, showing, submitEnd, submitStart, warning } from "lostcoords/ui/helpers/unsaved"

const on = (type, handler) => document.addEventListener(type, handler)

onSubmission({
  start: (request) => submitStart(request.form, request.safe, request),
  end: (request) => submitEnd(request.form, request.safe, request.success === true, request),
})

on("htmx:config:request", (event) => {
  const { ctx } = event.detail
  const { request } = ctx
  if (ctx.target !== document.body || request.headers["HX-History-Restore-Request"]) return
  const form = warning()
  if (!form || form === request.form) return
  event.preventDefault()
  askToLeave(form).then((leave) => {
    if (leave)
      globalThis.htmx.ajax(request.method, request.action, {
        source: ctx.sourceElement,
        event: { submitter: request.submitter },
        push: ctx.push,
        replace: ctx.replace,
      })
  })
})

// --- Back and Forward ---------------------------------------------------------------------------

const INDEX = "lcIndex"
// The index and address of the page shown.
let at = history.state?.[INDEX] ?? 0
let page = location.href
let undoing = false
let asking = false

const stamp = (index) => history.replaceState({ ...history.state, [INDEX]: index }, "")

// htmx stamps the first entry as it first swaps, over any state of ours: it is stamped again, still
// the page that is leaving, as the history updates.
on("htmx:before:history:update", () => stamp(at))
on("htmx:after:history:update", ({ detail }) => {
  if (detail.history.type === "push") at += 1
  stamp(at)
  page = location.href
})
on("lc:arrive", ({ detail: { kind } }) => {
  if (kind !== "load" && kind !== "restore") return
  at = history.state?.[INDEX] ?? at
  page = location.href
})

on("htmx:before:history:restore", (event) => {
  const to = history.state?.[INDEX]
  if (to === undefined) return
  if (undoing && to === at) {
    undoing = false
    showing(null)
    return event.preventDefault()
  }
  const form = warning()
  if (to === at || !(form || asking)) return
  event.preventDefault()
  undoing = true
  showing(new URL(page))
  history.go(at - to)
  if (asking) return
  asking = true
  askToLeave(form)
    .then((leave) => {
      if (leave) history.go(to - at)
    })
    .finally(() => {
      asking = false
    })
})
