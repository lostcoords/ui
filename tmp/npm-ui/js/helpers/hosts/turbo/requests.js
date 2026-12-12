import { Turbo } from "@hotwired/turbo-rails"
import {
  carriesFile,
  durationOf,
  idempotencyKeyFor,
  receipts,
  reported,
  reportRequestFailure,
  reportsRequests,
  restorers,
  retryAfterOf,
  retryTargets,
} from "../../requests.js"
import { BASES } from "../../toast.js"


const PENDING = "data-lc-pending"
const LEAST_WAIT = 1
const NETWORK_GRACE = 300
const SLOW = 10_000
const TIMEOUT = 40_000
const SLOW_ATTRIBUTE = "data-lc-slow"

let pressed = null
const links = new WeakMap()
const submitters = new WeakMap()
const submissions = new Set()
const swapped = new WeakSet()
const askers = new WeakMap()
const inflight = new Map()
const reprocessed = new WeakSet()

document.addEventListener("click", press, { capture: true })
document.addEventListener("submit", noteFocus, { capture: true })
document.addEventListener("turbo:before-fetch-request", requestStarted)
document.addEventListener("turbo:before-fetch-response", responded)
document.addEventListener("turbo:fetch-request-error", errored)
document.addEventListener("turbo:submit-start", submitStarted)
document.addEventListener("turbo:submit-end", submitEnded)
document.addEventListener("turbo:frame-missing", frameMissing)
document.addEventListener("turbo:before-stream-render", keepTemplate)
document.addEventListener("lc:arrive", ({ detail: { kind } }) => {
  if (kind === "load") settle(document.documentElement)
})
document.addEventListener("lc:leave", ({ detail: { incoming } }) => {
  for (const element of incoming?.querySelectorAll(`[${PENDING}]`) ?? [])
    element.removeAttribute(PENDING)
})


function press(event) {
  const link = event.target.closest?.("a[href]")
  if (!link) return
  pressed = link
  setTimeout(() => {
    if (pressed === link) pressed = null
  })
}

function requestStarted(event) {
  const target = event.target
  const { url, fetchOptions } = event.detail
  if (target.localName === "a" || fetchOptions.headers?.["X-Sec-Purpose"] === "prefetch") return

  if (target instanceof HTMLFormElement) sign(target, fetchOptions)
  if (target.localName === "turbo-frame") target.setAttribute(PENDING, "")
  const link = pressed && sameAddress(pressed.href, url) ? pressed : null
  const previous = links.get(target)
  if (previous && previous !== link) previous.removeAttribute(PENDING)
  if (link) {
    links.set(target, link)
    link.setAttribute(PENDING, "")
  } else {
    links.delete(target)
  }
  watch(target, link, event.detail)
}

function limitOf(target, link, body) {
  const value = (link?.closest("[data-lc-timeout]") ?? target.closest("[data-lc-timeout]"))
    ?.getAttribute("data-lc-timeout")
    ?.trim()
  if (value === "none") return 0
  return durationOf(value) || (carriesFile(body) ? 0 : TIMEOUT)
}

function watch(target, link, { fetchOptions, url }) {
  unwatch(target)
  const marked = link && target === document.documentElement ? [link] : [target, link]
  const record = { marked: marked.filter(Boolean), url: url.href }
  record.slow = setTimeout(() => {
    for (const element of record.marked) element.setAttribute(SLOW_ATTRIBUTE, "")
  }, SLOW)
  inflight.set(target, record)

  const limit = limitOf(target, link, fetchOptions.body)
  if (!limit || !reportsRequests()) return
  const controller = new AbortController()
  const original = fetchOptions.signal
  if (original?.aborted) controller.abort()
  else
    original?.addEventListener(
      "abort",
      () => {
        controller.abort()
        if (inflight.get(target) === record) unwatch(target)
      },
      { once: true },
    )
  fetchOptions.signal = controller.signal
  record.timeout = setTimeout(() => timedOut(target, record, fetchOptions, controller), limit)
}

function unwatch(target) {
  const record = inflight.get(target)
  if (!record) return
  clearTimeout(record.slow)
  clearTimeout(record.timeout)
  for (const element of record.marked) element.removeAttribute(SLOW_ATTRIBUTE)
  inflight.delete(target)
}

function timedOut(target, record, fetchOptions, controller) {
  const visit = Turbo.session?.navigator?.currentVisit
  const request =
    target !== document.documentElement
      ? owner(target)
      : visit?.request?.fetchOptions === fetchOptions
        ? owner(target, visit.request)
        : null
  controller.abort()
  unwatch(target)
  if (!request) return settle(target)
  keepScreen(request)
  failed(request, { kind: "timeout", status: null, url: record.url })
}

function sameAddress(href, url) {
  const a = new URL(href, document.baseURI)
  const b = new URL(url, document.baseURI)
  a.hash = b.hash = ""
  return a.href === b.href
}

function settle(target) {
  unwatch(target)
  target.removeAttribute(PENDING)
  links.get(target)?.removeAttribute(PENDING)
  links.delete(target)
}

let focusedAtSubmit = null
function noteFocus() {
  focusedAtSubmit = document.activeElement
}

function submitStarted({ detail: { formSubmission } }) {
  const { formElement: form, submitter } = formSubmission
  submissions.add(formSubmission)
  form.setAttribute(PENDING, "")
  submitters.set(form, submitter)
  if (!submitter?.disabled) return
  if (submitter !== document.activeElement && submitter !== focusedAtSubmit) return

  submitter.disabled = false
  submitter.setAttribute("aria-disabled", "true")
  swapped.add(submitter)
  if (document.activeElement !== submitter) submitter.focus({ preventScroll: true })
}

function submitEnded({ detail: { formSubmission } }) {
  const { formElement: form, submitter } = formSubmission
  submissions.delete(formSubmission)
  const answer = formSubmission.result?.fetchResponse
  if (answer?.statusCode < 500 && !stillProcessing(answer)) receipts.delete(form)
  if (answer && !stillProcessing(answer)) reprocessed.delete(form)
  settle(form)
  if (submitter && swapped.has(submitter)) {
    swapped.delete(submitter)
    submitter.removeAttribute("aria-disabled")
  }
}


function sign(form, fetchOptions) {
  if (fetchOptions.method === "GET" || form.dataset.lcIdempotency === "false") return

  fetchOptions.headers["Idempotency-Key"] = idempotencyKeyFor(form, fetchOptions.body)
}

const stillProcessing = (answer) =>
  answer.statusCode === 409 && answer.header("Lc-Failure") === "processing"


function owner(target, request = null) {
  if (target instanceof HTMLFormElement) return { kind: "form", target }
  if (target.localName === "turbo-frame") return { kind: "frame", target }
  if (target !== document.documentElement) return null

  const visit = Turbo.session?.navigator?.currentVisit
  if (visit?.state !== "started" || !visit.request || visit.action === "restore") return null
  if (request && visit.request !== request) return null
  if (visit.historyChanged || target.hasAttribute("data-turbo-preview")) return null
  return { kind: "visit", target, visit }
}

function retryFor({ kind, target, visit }) {
  if (kind === "visit") {
    const { location, action } = visit
    return () => Turbo.visit(location.href, { action })
  }
  if (!target.isConnected) return null
  const submitter = submitters.get(target)
  const retry =
    kind === "frame"
      ? () => target.isConnected && target.reload()
      : () => {
          if (!target.isConnected) return
          const restore = restorers.get(target)
          if (restore && !busy(target)) {
            restorers.delete(target)
            restore()
          }
          target.requestSubmit(
            submitter?.isConnected && submitter.form === target ? submitter : null,
          )
        }
  retryTargets.set(retry, target)
  return retry
}

function busy(form) {
  for (const { formElement } of submissions) if (formElement === form) return true
  return false
}

function sender(target, { request, response } = {}) {
  if (target !== document.documentElement) return target
  for (const { formElement: form, fetchRequest } of submissions) {
    if (form.isConnected) continue
    if (request ? fetchRequest === request : fetchRequest.url.href === response.url) return form
  }
  return target
}

function responded(event) {
  const frame = event.target.localName === "turbo-frame"
  if (frame) settle(event.target)
  const { fetchResponse } = event.detail
  const target = sender(event.target, fetchResponse)
  unwatch(target)
  askers.set(fetchResponse.response, target)
  const status = fetchResponse.statusCode
  if (status < 400 || !reportsRequests()) return
  const request = owner(target)
  if (!request) return

  if (status === 409 && stillProcessing(fetchResponse) && request.kind === "form")
    return processing(event, request, fetchResponse)
  if (status < 500) return refused(event, request, fetchResponse)
  event.preventDefault()
  keepScreen(request)
  const retryAfter = retryAfterOf(fetchResponse.response.headers)
  failed(request, {
    kind: status === 503 && retryAfter ? "unavailable" : "server",
    status,
    url: fetchResponse.location.href,
    retryAfter,
  })
}

function processing(event, request, fetchResponse) {
  const form = request.target
  event.preventDefault()
  const url = fetchResponse.location.href
  if (reprocessed.has(form)) {
    reprocessed.delete(form)
    keepScreen(request)
    return failed(request, { kind: "server", status: 409, url })
  }
  reprocessed.add(form)
  const wait = (retryAfterOf(fetchResponse.response.headers) ?? LEAST_WAIT) * 1000
  setTimeout(() => retryFor(request)?.(), wait)
}

function refusalOf(response, { foreign }) {
  const status = response.status ?? response.statusCode
  const headers = response.headers ?? response.response.headers
  const failure = headers.get("Lc-Failure")
  const url = response.url ?? response.location.href
  const retryAfter = retryAfterOf(headers)
  let kind = "server"
  if (failure === "session" || status === 401 || status === 403 || (status === 422 && foreign))
    kind = "session"
  else if (status === 413) kind = "too_large"
  else if (status === 429) kind = "throttled"
  return { kind, status, url, retryAfter }
}

const appsOwn = (html) => html.includes("data-lc-request-toasts")

async function refused(event, request, fetchResponse) {
  if (request.kind === "visit" || fetchResponse.contentType?.includes("turbo-stream")) return
  const framed =
    request.kind === "frame" || request.target.closest("turbo-frame, [data-turbo-frame]")
  const submission =
    request.kind === "form" && !framed
      ? [...submissions].findLast(({ formElement }) => formElement === request.target)
      : null
  if (submission) event.preventDefault()
  const html = (await fetchResponse.responseHTML)?.trim()
  if (html) {
    if (!submission) return
    if (appsOwn(html))
      return submission.requestFailedWithResponse(submission.fetchRequest, fetchResponse)
    return failed(request, refusalOf(fetchResponse, { foreign: true }))
  }
  const detail = refusalOf(fetchResponse, { foreign: false })
  if (detail.kind !== "server" || detail.status === 408) failed(request, detail)
}

function errored(event) {
  if (event.target.localName === "turbo-frame") settle(event.target)
  if (!reportsRequests()) return
  const { request: fetchRequest, error } = event.detail
  const target = sender(event.target, { request: fetchRequest })
  unwatch(target)
  const request = owner(target, fetchRequest)
  if (!request) return

  if (error instanceof Error) reported.add(error)
  if (request.kind === "visit") event.preventDefault()
  keepScreen(request)
  setTimeout(() => {
    if (document.visibilityState === "hidden") return
    failed(request, { kind: "network", status: null, url: fetchRequest.url.href })
  }, NETWORK_GRACE)
}

function frameMissing(event) {
  if (event.defaultPrevented || !reportsRequests()) return
  const { response } = event.detail
  const asker = askers.get(response) ?? event.target
  const request = owner(asker)
  event.preventDefault()

  if (response.status === 429) {
    failed(request, refusalOf(response, { foreign: false }))
  } else if (response.status < 500 && (response.redirected || asker === event.target)) {
    if (response.ok || response.redirected) return pageFailed(event.target, asker, response)
    response
      .clone()
      .text()
      .then((html) =>
        appsOwn(html) || response.status === 404 || response.status === 410
          ? pageFailed(event.target, asker, response)
          : failed(request, refusalOf(response, { foreign: true })),
      )
  } else if (response.status < 500) {
    failed(request, refusalOf(response, { foreign: true }))
  } else {
    const retryAfter = retryAfterOf(response.headers)
    failed(request, {
      kind: response.status === 503 && retryAfter ? "unavailable" : "server",
      status: response.status,
      url: response.url,
      retryAfter,
    })
  }
}

function pageFailed(frame, asker, response) {
  const form = asker instanceof HTMLFormElement ? asker : null
  const event = new CustomEvent("lc-request:failed", {
    bubbles: true,
    cancelable: true,
    detail: {
      kind: "page",
      status: response.status,
      url: response.url,
      retry: null,
      retryAfter: null,
      attempts: null,
      form,
    },
  })
  if (!frame.dispatchEvent(event)) return
  if (response.ok) Turbo.visit(response.url)
  else location.assign(response.url)
}

function keepScreen({ kind, target, visit }) {
  if (kind === "frame") target.setAttribute("complete", "")
  if (kind !== "visit") return

  visit.cancel()
  Turbo.session.adapter.visitFailed?.(visit)
  target.removeAttribute("aria-busy")
  target.removeAttribute("data-turbo-visit-direction")
  settle(target)
}

function failed(request, detail) {
  let retry = retryFor(request)
  if (detail.kind === "session") retry = () => location.reload()
  else if (detail.kind === "too_large" || (detail.kind === "throttled" && !detail.retryAfter))
    retry = null
  reportRequestFailure(request.target, { ...detail, retry })
}

function keepTemplate(event) {
  const kept = [...document.querySelectorAll(BASES)].map((t) => [t, t.parentElement])
  if (kept.length === 0) return
  const render = event.detail.render
  event.detail.render = async (stream) => {
    await render(stream)
    for (const [template, region] of kept)
      if (!template.isConnected && region.isConnected) region.prepend(template)
  }
}

