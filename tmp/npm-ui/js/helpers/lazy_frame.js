
const LAZY = ".lc-lazy-frame"
const ROOT = '[data-slot="infinite-scroll"]'
const ITEMS = '[data-slot="infinite-scroll-items"]'
const NEXT = '[data-slot="infinite-scroll-next"]'
const STATUS = '[data-slot="infinite-scroll-status"]'
const MESSAGE = ':scope > [data-slot="lazy-frame-error"] > [data-slot="lazy-frame-message"]'
const POLLED = "[data-lc-poll]"

const retried = new WeakSet()
const pressed = new WeakSet()
const shown = new WeakSet()
const attempts = new WeakMap()
const timers = new WeakMap()
const reports = new WeakMap()
const RETRIES = 2
const LONGEST_WAIT = 8000
let delegated = false

export function delegateLazyFrames() {
  if (delegated) return
  delegated = true

  document.addEventListener("turbo:before-fetch-request", ({ target }) => {
    if (!target.matches?.(`${LAZY}, ${NEXT}`)) return
    target.removeAttribute("data-state")
    const message = target.querySelector(MESSAGE)
    if (message) message.textContent = ""
  })
  document.addEventListener("turbo:before-fetch-response", (event) => {
    const { target } = event
    const { fetchResponse } = event.detail
    if (target.matches?.(LAZY) && !fetchResponse.succeeded)
      failed(target, fail, fetchResponse.statusCode >= 500)
    const root = target.matches?.(NEXT) && target.closest(ROOT)
    if (!root) return
    event.preventDefault()
    append(root, target, fetchResponse)
  })
  document.addEventListener("turbo:frame-missing", (event) => {
    const { target } = event
    if (!target.matches(LAZY)) return
    if (event.detail.response.redirected && target.matches(`${POLLED}, :has(${POLLED})`)) return
    event.preventDefault()
    failed(target, fail, event.detail.response.status >= 500)
  })
  document.addEventListener("turbo:fetch-request-error", ({ target, detail }) => {
    if (target.matches?.(LAZY)) failed(target, fail, true)
    else if (target.matches?.(NEXT) && target.closest(ROOT)) failed(target, failNextOf, true)
    else return
    if (detail.error instanceof Error) shown.add(detail.error)
  })
  addEventListener("unhandledrejection", (event) => {
    if (shown.has(event.reason)) event.preventDefault()
  })
  document.addEventListener("turbo:frame-load", ({ target }) => {
    forget(target)
    if (!retried.has(target)) return
    retried.delete(target)
    if (document.activeElement && document.activeElement !== document.body) return
    target.tabIndex = -1
    target.focus({ preventScroll: true })
  })
  document.addEventListener(
    "lc-request:failed",
    (event) => {
      const { target } = event
      if (!target.matches?.(`${LAZY}, ${NEXT}`)) return
      const { kind, status } = event.detail
      event.preventDefault()
      if (kind === "timeout") failed(target, target.matches(LAZY) ? fail : failNextOf, true)
      const counted = (reports.get(target) ?? 0) + 1
      const again =
        ["network", "timeout", "unavailable"].includes(kind) || (kind === "server" && status >= 500)
      if (again && counted <= RETRIES && !polled(target)) {
        reports.set(target, counted)
        event.stopPropagation()
      } else event.detail.attempts = counted
    },
    true,
  )
  addEventListener("online", cameOnline)
  document.addEventListener("click", clicked)
  document.addEventListener("turbo:before-morph-element", ({ target, detail }) => {
    if (target.matches?.(ROOT) && target.hasAttribute("data-lc-infinite-scroll-pages"))
      keepPages(target, detail.newElement)
  })
  document.addEventListener("turbo:before-cache", () => {
    for (const status of document.querySelectorAll(STATUS)) status.textContent = ""
  })
}

function clicked(event) {
  const retry = event.target.closest?.("[data-lc-lazy-frame-retry]")
  const frame = retry?.closest(LAZY)
  if (frame) {
    retried.add(frame)
    forget(frame)
    frame.reload()
    return
  }

  const link = event.target.closest?.(`${NEXT} > a[href]`)
  if (
    !link ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return
  const loader = link.parentElement
  if (!loader.closest(ROOT)) return
  event.preventDefault()
  pressed.add(loader)
  forget(loader)
  loadNext(loader)
}

function loadNext(loader) {
  if (loader.hasAttribute("busy")) return
  loader.disabled = false
  if (loader.loading === "lazy") {
    loader.removeAttribute("complete")
    loader.loading = "eager"
  } else loader.reload()
}

async function append(root, loader, fetchResponse) {
  const html = fetchResponse.succeeded ? await fetchResponse.responseHTML : undefined
  const answer = html?.trim() && new DOMParser().parseFromString(html, "text/html")
  const page = answer?.getElementById(root.id)
  const incoming = page?.querySelector(`:scope > ${ITEMS}`)
  const items = root.querySelector(`:scope > ${ITEMS}`)
  if (!loader.isConnected) return
  if (fetchResponse.succeeded && !answer) return end(root, loader)
  if (!incoming || !items) return failed(loader, failNextOf, fetchResponse.statusCode >= 500)
  const streams = [...answer.querySelectorAll("turbo-stream")].filter(
    (stream) => !incoming.contains(stream),
  )

  const focused = loader.contains(document.activeElement)
  const press = pressed.has(loader)
  pressed.delete(loader)
  const added = [...incoming.children].map((item) => document.adoptNode(item))
  items.append(...added)
  const following = page.querySelector(`:scope > ${NEXT}`)
  following?.removeAttribute("disabled")
  if (following) loader.after(document.adoptNode(following))
  if (focused) {
    const link = !press && following?.querySelector(":scope > a[href]")
    if (link) link.focus({ preventScroll: true })
    else if (added[0]) {
      if (!added[0].hasAttribute("tabindex")) added[0].tabIndex = -1
      added[0].focus({ preventScroll: !press })
    }
  }
  loader.remove()
  root.setAttribute(
    "data-lc-infinite-scroll-pages",
    String((Number(root.getAttribute("data-lc-infinite-scroll-pages")) || 0) + 1),
  )

  const status = root.querySelector(`:scope > ${STATUS}`)
  if (status) {
    const count = added.length
    announce(status, (count === 1 ? status.dataset.one : status.dataset.other) ?? "", count)
  }
  root.dispatchEvent(
    new CustomEvent("lc-infinite-scroll:load", {
      bubbles: true,
      detail: { count: added.length, items: added },
    }),
  )
  document.body.append(...streams.map((stream) => document.adoptNode(stream)))
}

function end(root, loader) {
  pressed.delete(loader)
  if (loader.contains(document.activeElement)) {
    const last = root.querySelector(`:scope > ${ITEMS}`)?.lastElementChild
    if (last) {
      if (!last.hasAttribute("tabindex")) last.tabIndex = -1
      last.focus({ preventScroll: true })
    }
  }
  loader.remove()
}

function keepPages(root, incoming) {
  const items = root.querySelector(`:scope > ${ITEMS}`)
  const fresh = incoming?.querySelector(`:scope > ${ITEMS}`)
  if (!items || !fresh) return

  const first = [...fresh.children]
  const ids = new Set(first.map((item) => item.id).filter(Boolean))
  const held = [...items.children]
  let from = first.length
  if (ids.size) {
    from = 0
    for (const item of first.toReversed()) {
      const at = item.id ? held.findIndex((old) => old.id === item.id) : -1
      if (at >= 0) {
        from = at + 1
        break
      }
    }
  }
  for (const item of held.slice(from))
    if (!item.id || !ids.has(item.id)) fresh.append(item.cloneNode(true))

  const loader = root.querySelector(`:scope > ${NEXT}`)
  const next = incoming.querySelector(`:scope > ${NEXT}`)
  if (loader && next) next.replaceWith(loader.cloneNode(true))
  else if (loader) fresh.after(loader.cloneNode(true))
  else next?.remove()
  incoming.setAttribute(
    "data-lc-infinite-scroll-pages",
    root.getAttribute("data-lc-infinite-scroll-pages"),
  )
}

function failed(frame, show, retriable) {
  const tried = attempts.get(frame) ?? 0
  if (!retriable || polled(frame) || tried >= RETRIES || !frame.isConnected) return show(frame)
  attempts.set(frame, tried + 1)
  clearTimeout(timers.get(frame))
  const wait = Math.random() * Math.min(LONGEST_WAIT, 1000 * 2 ** tried)
  timers.set(
    frame,
    setTimeout(() => again(frame), wait),
  )
}

const polled = (frame) => frame.matches(`${POLLED}, :has(${POLLED})`)

function forget(frame) {
  attempts.delete(frame)
  reports.delete(frame)
}

function again(frame) {
  if (!frame.isConnected || frame.hasAttribute("busy")) return
  if (frame.matches(NEXT)) loadNext(frame)
  else frame.reload()
}

function cameOnline() {
  for (const frame of document.querySelectorAll(`:is(${LAZY}, ${NEXT})[data-state="error"]`)) {
    forget(frame)
    again(frame)
  }
}

function fail(frame) {
  frame.setAttribute("data-state", "error")
  const message = frame.querySelector(MESSAGE)
  if (message) message.textContent = message.dataset.message
}

function failNextOf(loader) {
  const root = loader.closest(ROOT)
  if (root) failNext(root, loader)
}

function failNext(root, loader) {
  pressed.delete(loader)
  loader.setAttribute("data-state", "error")
  const status = root.querySelector(`:scope > ${STATUS}`)
  if (status) announce(status, status.dataset.failed ?? "")
}

function announce(status, template, count) {
  const text = template.replace("%{count}", count)
  status.textContent = status.textContent === text ? `${text}\u00a0` : text
}
