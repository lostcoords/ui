// Every lc_lazy_frame and lc_infinite_scroll on the page, now and later, through listeners on the
// document: neither carries a controller. Turbo loads the frames; these listeners handle what Turbo
// leaves to the app.
//
// - A lazy frame whose request fails (no connection, or a page without its frame) shows its message
//   and a button that tries again (data-state="error"), not Turbo's "Content missing".
// - An infinite list's next page arrives in its lazy frame. Its items are appended to the list, the
//   frame is replaced by the next page's frame (or removed on the last page), the status region says
//   how many arrived, and the root dispatches lc-infinite-scroll:load with { count, items }. The
//   frame's link loads the page in place when pressed, and tries again after a failure.
// - A list that has grown keeps its pages through a Turbo refresh's morph
//   (data-lc-infinite-scroll-pages counts them), and through Back from Turbo's cache.
// `import "lostcoords/ui"` calls delegateLazyFrames; calling it again does nothing.

const LAZY = ".lc-lazy-frame"
const ROOT = '[data-slot="infinite-scroll"]'
const ITEMS = '[data-slot="infinite-scroll-items"]'
const NEXT = '[data-slot="infinite-scroll-next"]'
const STATUS = '[data-slot="infinite-scroll-status"]'
const MESSAGE = ':scope > [data-slot="lazy-frame-error"] > [data-slot="lazy-frame-message"]'

// Frames whose retry was pressed, to take focus back once they load: the button goes with the
// placeholder.
const retried = new WeakSet()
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
    if (target.matches?.(LAZY) && !fetchResponse.succeeded) fail(target)
    const root = target.matches?.(NEXT) && target.closest(ROOT)
    if (!root) return
    event.preventDefault()
    append(root, target, fetchResponse)
  })
  // A page without the frame: an error page, or one the server no longer has. A polled frame keeps
  // what it showed.
  document.addEventListener("turbo:frame-missing", (event) => {
    if (!event.target.matches(`${LAZY}, [data-lc-poll]`)) return
    event.preventDefault()
    if (event.target.matches(LAZY)) fail(event.target)
  })
  document.addEventListener("turbo:fetch-request-error", ({ target }) => {
    if (target.matches?.(LAZY)) fail(target)
    else if (target.matches?.(NEXT) && target.closest(ROOT)) failNext(target.closest(ROOT), target)
  })
  document.addEventListener("turbo:frame-load", ({ target }) => {
    if (!retried.has(target)) return
    retried.delete(target)
    if (document.activeElement && document.activeElement !== document.body) return
    target.tabIndex = -1
    target.focus({ preventScroll: true })
  })
  document.addEventListener("click", clicked)
  document.addEventListener("turbo:before-morph-element", (event) => {
    if (event.target.matches?.(ROOT) && event.target.hasAttribute("data-lc-infinite-scroll-pages"))
      event.preventDefault()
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
  if (loader.hasAttribute("busy")) return
  // A lazy frame loads once it is eager; one that loaded and failed loads again.
  if (loader.loading === "lazy") loader.loading = "eager"
  else loader.reload()
}

async function append(root, loader, fetchResponse) {
  const html = fetchResponse.succeeded ? await fetchResponse.responseHTML : undefined
  const page = html && new DOMParser().parseFromString(html, "text/html").getElementById(root.id)
  const incoming = page?.querySelector(`:scope > ${ITEMS}`)
  const items = root.querySelector(`:scope > ${ITEMS}`)
  if (!loader.isConnected) return
  if (!incoming || !items) return failNext(root, loader)

  const focused = loader.contains(document.activeElement)
  const added = [...incoming.children].map((item) => document.adoptNode(item))
  items.append(...added)
  const following = page.querySelector(`:scope > ${NEXT}`)
  if (following) loader.replaceWith(document.adoptNode(following))
  else loader.remove()
  root.setAttribute(
    "data-lc-infinite-scroll-pages",
    String((Number(root.getAttribute("data-lc-infinite-scroll-pages")) || 0) + 1),
  )

  const status = root.querySelector(`:scope > ${STATUS}`)
  if (status) {
    const count = added.length
    announce(status, (count === 1 ? status.dataset.one : status.dataset.other) ?? "", count)
  }
  // The link that had focus is gone: the first new item takes it, so the next Tab is in the page.
  if (focused && added[0]) {
    if (!added[0].hasAttribute("tabindex")) added[0].tabIndex = -1
    added[0].focus()
  }
  root.dispatchEvent(
    new CustomEvent("lc-infinite-scroll:load", {
      bubbles: true,
      detail: { count: added.length, items: added },
    }),
  )
}

function fail(frame) {
  frame.setAttribute("data-state", "error")
  const message = frame.querySelector(MESSAGE)
  if (message) message.textContent = message.dataset.message
}

function failNext(root, loader) {
  loader.setAttribute("data-state", "error")
  const status = root.querySelector(`:scope > ${STATUS}`)
  if (status) announce(status, status.dataset.failed ?? "")
}

// The same words twice in a row would not be read again, so a repeat differs by a no-break space.
function announce(status, template, count) {
  const text = template.replace("%{count}", count)
  status.textContent = status.textContent === text ? `${text}\u00a0` : text
}
