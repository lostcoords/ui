// Turbo's half of unsaved: the questions a person is asked before Turbo leaves the page, and the
// submissions Turbo reports. The dirty and draft core is helpers/unsaved.
import { Turbo } from "@hotwired/turbo-rails"
import { host } from "lostcoords/ui/helpers/host"
import { askToLeave, showing, submitEnd, submitStart, warning } from "lostcoords/ui/helpers/unsaved"

document.addEventListener("turbo:submit-start", ({ target, detail: { formSubmission } }) =>
  submitStart(target, formSubmission.isSafe, formSubmission),
)
document.addEventListener("turbo:submit-end", ({ target, detail }) =>
  submitEnd(target, detail.formSubmission.isSafe, detail.success, detail.formSubmission),
)
document.addEventListener("turbo:before-stream-render", noteRefresh)
document.addEventListener("turbo:click", () => {
  refreshTo = null
})
document.addEventListener("turbo:before-visit", beforeVisit)
// Before Turbo's own listener: a window's listeners run in the order they were added (in
// Chromium, capture or not), and Turbo added its own as it started, so it goes after this one.
window.addEventListener("popstate", beforeTraverse, { capture: true })
const { onPopState, started } = Turbo.session.history ?? {}
if (started && onPopState) {
  window.removeEventListener("popstate", onPopState, false)
  window.addEventListener("popstate", onPopState, false)
}

// A stream's refresh (turbo_stream.refresh) on a page that morphs keeps the page and the form on
// it, so it doesn't ask. Turbo starts the refresh's visit a moment after the stream renders, once no
// other refresh follows, and its turbo:before-visit carries only the address, as a link to this
// page's does, whose visit replaces the page: the next visit after a refresh, to its address, is
// the refresh's, unless a link was clicked meanwhile.
let refreshTo = null
function noteRefresh(event) {
  const stream = event.target
  if (stream.getAttribute("action") !== "refresh") return
  const meta = document.head.querySelector('meta[name="turbo-refresh-method"]')
  if ((stream.getAttribute("method") || meta?.content) !== "morph") return
  const { render } = event.detail
  event.detail.render = (stream) => {
    refreshTo = new URL(stream.baseURI).href
    return render(stream)
  }
}

// A snapshot would restore the discarded field values and dirty flag even after the draft
// is gone. Skip this page's snapshot only when the visitor confirms leaving.
async function discardBeforeLeaving(form) {
  if (!(await askToLeave(form))) return false
  Turbo.cache.exemptPageFromCache()
  return true
}

function beforeVisit(event) {
  const { url } = event.detail
  const refresh = url === refreshTo
  refreshTo = null
  const form = warning()
  if (!form || refresh) return
  event.preventDefault()
  discardBeforeLeaving(form).then((leave) => {
    if (leave) host.visit(url)
  })
}

// Back and Forward: Turbo restores the page from popstate, once the address has changed, with no
// turbo:before-visit. Before Turbo hears it, the history steps back to the page shown, and the form
// asks; Leave takes the same step again. A step while the question is open is undone too. Until the
// step is undone the address is the other page's: shown is the page's own, for its drafts.
let shown = null
let undoing = false
let asking = false
function beforeTraverse(event) {
  const to = event.state?.turbo?.restorationIndex
  const at = Turbo.session.history?.currentIndex
  if (to === undefined || at === undefined) return
  if (undoing && to === at) {
    undoing = false
    shown = null
    showing(null)
    event.stopImmediatePropagation()
    return
  }
  const form = warning()
  if (to === at || !(form || asking)) return
  event.stopImmediatePropagation()
  undoing = true
  shown ??= Turbo.session.history.location ?? null
  showing(shown)
  history.go(at - to)
  if (asking) return
  asking = true
  discardBeforeLeaving(form)
    .then((leave) => {
      if (leave) history.go(to - at)
    })
    .finally(() => {
      asking = false
    })
}
