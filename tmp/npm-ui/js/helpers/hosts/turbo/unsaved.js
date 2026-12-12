import { Turbo } from "@hotwired/turbo-rails"
import { host } from "../../host.js"
import { askToLeave, showing, submitEnd, submitStart, warning } from "../../unsaved.js"

document.addEventListener("turbo:submit-start", ({ target, detail: { formSubmission } }) =>
  submitStart(target, formSubmission.isSafe),
)
document.addEventListener("turbo:submit-end", ({ target, detail }) =>
  submitEnd(target, detail.formSubmission.isSafe, detail.success),
)
document.addEventListener("turbo:before-stream-render", noteRefresh)
document.addEventListener("turbo:click", () => {
  refreshTo = null
})
document.addEventListener("turbo:before-visit", beforeVisit)
window.addEventListener("popstate", beforeTraverse, { capture: true })
const { onPopState, started } = Turbo.session.history ?? {}
if (started && onPopState) {
  window.removeEventListener("popstate", onPopState, false)
  window.addEventListener("popstate", onPopState, false)
}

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

function beforeVisit(event) {
  const { url } = event.detail
  const refresh = url === refreshTo
  refreshTo = null
  const form = warning()
  if (!form || refresh) return
  event.preventDefault()
  askToLeave(form).then((leave) => {
    if (leave) host.visit(url)
  })
}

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
  askToLeave(form)
    .then((leave) => {
      if (leave) history.go(to - at)
    })
    .finally(() => {
      asking = false
    })
}
