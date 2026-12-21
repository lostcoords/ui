// Turbo's half of lazy_frame: Turbo loads the frames and says, by its events, when a request starts,
// arrives or fails. What a lazy frame and an infinite list do with it is helpers/lazy_frame's.
import {
  clearFailure,
  end,
  fail,
  failed,
  failNextOf,
  ITEMS,
  LAZY,
  landed,
  loaded,
  NEXT,
  ROOT,
  showed,
  takePress,
  useHost,
  wasShown,
} from "lostcoords/ui/helpers/lazy_frame"

const on = (type, handler) => document.addEventListener(type, handler)

useHost({
  // After Turbo has finished the last load: until then a lazy frame hasn't been loaded, by Turbo's
  // count, and its new src loads nothing, so a retry that came at once would leave it empty.
  reload: (frame) => frame.loaded.then(() => frame.reload()),
  busy: (element) => element.hasAttribute("busy"),
  press(loader) {
    loader.disabled = false
    // A lazy frame loads once it is eager, unless a failed answer marked it complete (helpers/requests
    // does, so it doesn't load by itself again); an eager one that failed loads again.
    if (loader.loading === "lazy") {
      loader.removeAttribute("complete")
      loader.loading = "eager"
    } else loader.reload()
  },
})

on("turbo:before-fetch-request", ({ target }) => {
  if (target.matches?.(`${LAZY}, ${NEXT}`)) clearFailure(target)
})
on("turbo:before-fetch-response", (event) => {
  const { target } = event
  const { fetchResponse } = event.detail
  // Turbo renders nothing for a failed answer that isn't a page with the frame.
  if (target.matches?.(LAZY) && !fetchResponse.succeeded)
    failed(target, fail, fetchResponse.statusCode >= 500, fetchResponse.response.headers)
  const root = target.matches?.(NEXT) && target.closest(ROOT)
  if (!root) return
  event.preventDefault()
  append(root, target, fetchResponse)
})
// A page without the frame: an error page, or one the server no longer has. A polled frame is
// helpers/poll's, which follows a redirect to its page.
on("turbo:frame-missing", (event) => {
  const { target } = event
  if (!target.matches(LAZY)) return
  if (event.detail.response.redirected && target.matches("[data-lc-poll], :has([data-lc-poll])"))
    return
  event.preventDefault()
  // A failed status was counted at turbo:before-fetch-response: one answer is one attempt.
  if (event.detail.response.ok) failed(target, fail, false)
})
on("turbo:fetch-request-error", ({ target, detail }) => {
  if (target.matches?.(LAZY)) failed(target, fail, true)
  else if (target.matches?.(NEXT) && target.closest(ROOT)) failed(target, failNextOf, true)
  else return
  showed(detail.error)
})
// Turbo throws a frame request's error ("Failed to fetch") again after this event, where nothing
// catches it. The frame has said so itself, so it is no unhandled rejection.
addEventListener("unhandledrejection", (event) => {
  if (wasShown(event.reason)) event.preventDefault()
})
on("turbo:frame-load", ({ target }) => loaded(target))

// The next page's answer: its items go on the list, its frame after them, and the <turbo-stream>
// actions it carries (outside the items; any inside run as the items arrive) once they are in.
async function append(root, loader, fetchResponse) {
  const html = fetchResponse.succeeded ? await fetchResponse.responseHTML : undefined
  const answer = html?.trim() && new DOMParser().parseFromString(html, "text/html")
  const page = answer?.getElementById(root.id)
  const incoming = page?.querySelector(`:scope > ${ITEMS}`)
  const items = root.querySelector(`:scope > ${ITEMS}`)
  if (!loader.isConnected) return
  if (fetchResponse.succeeded && !answer) return end(root, loader)
  if (!incoming || !items)
    return failed(
      loader,
      failNextOf,
      fetchResponse.statusCode >= 500,
      fetchResponse.response.headers,
    )
  const streams = [...answer.querySelectorAll("turbo-stream")].filter(
    (stream) => !incoming.contains(stream),
  )

  const focused = loader.contains(document.activeElement)
  const press = takePress(loader)
  const added = [...incoming.children].map((item) => document.adoptNode(item))
  items.append(...added)
  const following = page.querySelector(`:scope > ${NEXT}`)
  // Only the first page waits for a press.
  following?.removeAttribute("disabled")
  if (following) loader.after(document.adoptNode(following))
  landed(root, loader, { added, following, focused, press })
  document.body.append(...streams.map((stream) => document.adoptNode(stream)))
}
