// Turbo's half of upload_progress: while a Turbo submission has a file in it, the kit sends the
// request by XMLHttpRequest and hands Turbo the answer as a Response (the
// turbo:before-fetch-request event's detail.fetchRequest, which Turbo reads in place of its own
// fetch). Turbo then handles it as any other: a Turbo Stream renders, a redirect is visited, a 422
// renders the form again, an error reaches the kit's request failures. The request carries the
// headers Turbo's own would, X-Turbo-Request-Id included, which Turbo uses to leave alone the
// refresh a broadcast makes for the person's own request.
import { Turbo } from "@hotwired/turbo-rails"
import { carriesFile } from "lostcoords/ui/helpers/requests"
import { sendUpload } from "lostcoords/ui/helpers/upload_progress"

document.addEventListener("turbo:before-fetch-request", (event) => {
  const form = event.target
  const { fetchOptions, url, fetchRequest } = event.detail
  if (fetchRequest || !(form instanceof HTMLFormElement) || !carriesFile(fetchOptions.body)) return
  event.detail.fetchRequest = {
    response: sendUpload(form, url, fetchOptions, turboHeaders(url, fetchOptions.headers)),
  }
})

// The headers Turbo's fetch sends for these: Turbo.fetch adds its own (X-Turbo-Request-Id, which it
// also remembers) and hands them to window.fetch, so for the length of that call window.fetch
// only takes them down.
function turboHeaders(url, headers) {
  const fetched = window.fetch
  let sent = new Headers(headers)
  window.fetch = (_url, init) => {
    sent = new Headers(init?.headers)
    return new Promise(() => {})
  }
  try {
    Turbo.fetch(url, { headers })
  } finally {
    window.fetch = fetched
  }
  return sent
}
