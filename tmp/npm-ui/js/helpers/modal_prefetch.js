
const FRAME = "turbo-frame[data-lc-modal-frame]"
const FRESH_FOR = 10_000

let pressed = null

export function delegateModalPrefetch() {
  addEventListener("pointerdown", press, { capture: true, passive: true })
  addEventListener("pointercancel", forget, { capture: true, passive: true })
  addEventListener("turbo:before-prefetch", skipHover)
  addEventListener("turbo:before-fetch-request", handOver, true)
}

function modalFrameOf(link) {
  const around = link.closest("turbo-frame")
  const id =
    link.getAttribute("data-turbo-frame") ?? (around?.getAttribute("target") || around?.id || null)
  const frame = id && id !== "_top" ? document.getElementById(id) : null
  return frame?.matches(FRAME) ? frame : null
}

function linkOf(target) {
  const link = target.closest?.("a[href]:not([target]):not([download])")
  if (!link || link.closest("[data-turbo=false], [data-turbo-prefetch=false]")) return null
  return link.origin === location.origin ? link : null
}

function press(event) {
  if (!event.isPrimary || event.button !== 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const link = linkOf(event.target)
  const frame = link && modalFrameOf(link)
  if (!frame || (fresh() && pressed.url === link.href)) return

  forget()
  const abort = new AbortController()
  const response = fetch(link.href, {
    credentials: "same-origin",
    signal: abort.signal,
    headers: {
      Accept: "text/html, application/xhtml+xml",
      "Turbo-Frame": frame.id,
      "X-Sec-Purpose": "prefetch",
    },
  })
  const entry = { url: link.href, frame: frame.id, at: performance.now(), abort, response }
  response.catch(() => {
    if (pressed === entry) pressed = null
  })
  pressed = entry
}

function forget() {
  pressed?.abort.abort()
  pressed = null
}

function fresh() {
  return pressed && performance.now() - pressed.at < FRESH_FOR
}

function skipHover(event) {
  const link = linkOf(event.target)
  if (link && modalFrameOf(link)) event.preventDefault()
}

function handOver({ detail }) {
  const { url, fetchOptions } = detail
  if (!fresh() || url.href !== pressed.url) return
  if (fetchOptions.method !== "GET" || fetchOptions.headers["Turbo-Frame"] !== pressed.frame) return

  detail.fetchRequest = { response: pressed.response }
  pressed = null
}
