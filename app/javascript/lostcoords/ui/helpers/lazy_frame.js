// Every lc_lazy_frame and lc_infinite_scroll on the page, now and later, through listeners on the
// document: neither carries a controller. Turbo loads the frames; these listeners handle what Turbo
// leaves to the app.
//
// - A lazy frame whose request fails (no connection, or a page without its frame) shows its message
//   and a button that tries again (data-state="error"), not Turbo's "Content missing".
// - An infinite list's next page arrives in its lazy frame. Its items are appended to the list, the
//   frame is replaced by the next page's frame (or removed on the last page), the status region says
//   how many arrived, and the root dispatches lc-infinite-scroll:load with { count, items }. The
//   frame's link loads the page in place when pressed, and tries again after a failure. Focus on the
//   link stays on the page: a press moves it to the first new item, a page that loaded as the link
//   came into view keeps it on the link, now to the page after. The answer is a page with the list,
//   or only the list (a frame request's partial); the <turbo-stream> actions it carries are
//   performed once its items are in, and an answer with no content (204) ends the list.
// - A list rendered with start: :manual has its first link's frame disabled: it loads when pressed,
//   and every page after it loads as it comes into view.
// - A load that failed with no answer, a 5xx or a timeout tries twice more by itself before it shows
//   its message, after a wait drawn at random up to 1 s and then up to 2 s (full jitter, so frames
//   that failed together don't come back together). A 4xx doesn't retry. A frame or page that
//   failed loads again by itself when the browser comes back online.
// - Both show their own failure, so they keep the request-failure toast away (lc-request:failed),
//   and the rejection Turbo leaves unhandled for a request that never got an answer.
// - A list that has grown (data-lc-infinite-scroll-pages counts its pages) takes a Turbo refresh's
//   first page, with what changed on it, and keeps the pages it loaded after it, without the items
//   the new first page already holds (by id). It keeps its pages through Back from Turbo's cache.
// `import "lostcoords/ui"` calls delegateLazyFrames once lazy frame or infinite scroll markup is on
// the page (helpers/features); calling it again does nothing.

const LAZY = ".lc-lazy-frame"
const ROOT = '[data-slot="infinite-scroll"]'
const ITEMS = '[data-slot="infinite-scroll-items"]'
const NEXT = '[data-slot="infinite-scroll-next"]'
const STATUS = '[data-slot="infinite-scroll-status"]'
const MESSAGE = ':scope > [data-slot="lazy-frame-error"] > [data-slot="lazy-frame-message"]'
const POLLED = "[data-lc-poll]"

// Frames whose retry was pressed, to take focus back once they load: the button goes with the
// placeholder.
const retried = new WeakSet()
// Next-page frames whose link was pressed, rather than reached by scrolling or Tab.
const pressed = new WeakSet()
// The errors of requests that failed with no answer, which their frame has shown.
const shown = new WeakSet()
// Per frame, the loads it tried again by itself since it last loaded, and the timer of the next.
const attempts = new WeakMap()
const timers = new WeakMap()
// Per frame, the failures reported since it last loaded.
const reports = new WeakMap()
const RETRIES = 2
const LONGEST_WAIT = 8000
let delegated = false

export function delegateLazyFrames() {
  if (delegated) return
  delegated = true

  // A new request clears the failure, so a second one is read out again.
  document.addEventListener("turbo:before-fetch-request", ({ target }) => {
    if (!target.matches?.(`${LAZY}, ${NEXT}`)) return
    target.removeAttribute("data-state")
    const message = target.querySelector(MESSAGE)
    if (message) message.textContent = ""
  })
  document.addEventListener("turbo:before-fetch-response", (event) => {
    const { target } = event
    const { fetchResponse } = event.detail
    // Turbo renders nothing for a failed answer that isn't a page with the frame.
    if (target.matches?.(LAZY) && !fetchResponse.succeeded)
      failed(target, fail, fetchResponse.statusCode >= 500)
    const root = target.matches?.(NEXT) && target.closest(ROOT)
    if (!root) return
    event.preventDefault()
    append(root, target, fetchResponse)
  })
  // A page without the frame: an error page, or one the server no longer has. A polled frame is
  // helpers/poll's, which follows a redirect to its page.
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
  // Turbo throws a frame request's error ("Failed to fetch") again after this event, where nothing
  // catches it. The frame has said so itself, so it is no unhandled rejection.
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
  // Whatever failed, the frame says so itself, so no toast. A read that is tried again tells the
  // app once, when it gives up, with the number of loads in detail.attempts: the loads that fail
  // on the way are counted here and held back, and one that works says nothing. A request the kit
  // ended at its timeout has no answer or error event, so the frame counts it here.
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
  // A page Turbo keeps for Back doesn't announce again when it comes back.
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
  // A lazy frame loads once it is eager, unless a failed answer marked it complete (helpers/requests
  // does, so it doesn't load by itself again); an eager one that failed loads again.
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
  // Actions outside the items; any inside them run as the items arrive.
  const streams = [...answer.querySelectorAll("turbo-stream")].filter(
    (stream) => !incoming.contains(stream),
  )

  const focused = loader.contains(document.activeElement)
  const press = pressed.has(loader)
  pressed.delete(loader)
  const added = [...incoming.children].map((item) => document.adoptNode(item))
  items.append(...added)
  const following = page.querySelector(`:scope > ${NEXT}`)
  // Only the first page waits for a press.
  following?.removeAttribute("disabled")
  if (following) loader.after(document.adoptNode(following))
  // The link that had focus is about to go. Focus moves on before it does, never through the body
  // (Chrome reports that as focus leaving the page). A press goes on to the first new item; a page
  // that arrived as the link came into view, by scrolling or Tab, keeps the reader on the link,
  // which has moved on to the page after (or the first new item on the last page), without
  // scrolling it into view and so loading that page too.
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

// An answer with nothing in it: the list has no page after. Focus on the link goes to the last item.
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

// Gives the refreshed list, before the morph reads it, the pages this one loaded and its link to the
// page after them. The loaded items go on after the last item of the new first page that this list
// also holds, so an item added at the top doesn't push one out of sight; items without ids go on
// after as many as the new first page has.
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

// A load that failed. One that may work another time (no answer, a 5xx, a timeout) is tried again
// up to twice, after a wait drawn between nothing and 1 s, then 2 s; any other, and the third
// failure, shows its message.
function failed(frame, show, retriable) {
  const tried = attempts.get(frame) ?? 0
  // A polled frame has its own backoff (helpers/poll).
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

// A frame that is showing its failure loads again when the browser is back online.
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

// The same words twice in a row would not be read again, so a repeat differs by a no-break space.
function announce(status, template, count) {
  const text = template.replace("%{count}", count)
  status.textContent = status.textContent === text ? `${text}\u00a0` : text
}
