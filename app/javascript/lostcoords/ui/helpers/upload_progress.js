// Upload progress for a form that carries files. Turbo sends a form by fetch, which reports nothing
// of what it uploads, so while a Turbo submission has a file in it the kit sends the request by
// XMLHttpRequest instead and hands Turbo the answer as a Response (the turbo:before-fetch-request
// event's detail.fetchRequest, which Turbo reads in place of its own fetch). Turbo then handles it
// as any other: a Turbo Stream renders, a redirect is visited, a 422 renders the form again, an
// error reaches the kit's request failures. The form carries data-lc-uploading and
// --_lc-upload-progress (0 to 100) until the answer arrives, which the kit's stylesheet draws as a
// bar along the form's bottom edge, and which a screen reader hears at the start, at each quarter
// and at the end, in the words of a file input's data-lc-upload-label. The request carries the
// headers Turbo's own would, X-Turbo-Request-Id included, which Turbo uses to leave alone the
// refresh a broadcast makes for the person's own request. `import "lostcoords/ui"` loads this once the page has a
// multipart form; calling delegateUploads again does nothing.

import { Turbo } from "@hotwired/turbo-rails"
import { announce } from "lostcoords/ui/helpers/announce"
import { carriesFile } from "lostcoords/ui/helpers/requests"

let delegated = false

export function delegateUploads() {
  if (delegated) return
  delegated = true
  document.addEventListener("turbo:before-fetch-request", intercept)
}

function intercept(event) {
  const form = event.target
  const { fetchOptions, url, fetchRequest } = event.detail
  if (fetchRequest || !(form instanceof HTMLFormElement) || !carriesFile(fetchOptions.body)) return
  event.detail.fetchRequest = { response: send(form, url, fetchOptions) }
}

function send(form, url, { method, headers, body, signal }) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    const finish = () => {
      form.removeAttribute("data-lc-uploading")
      form.style.removeProperty("--_lc-upload-progress")
    }
    request.open(method, url)
    for (const [name, value] of turboHeaders(url, headers)) request.setRequestHeader(name, value)
    const label = form.querySelector("input[type=file][data-lc-upload-label]")?.dataset
      .lcUploadLabel
    let said = 0
    request.upload.addEventListener("progress", ({ lengthComputable, loaded, total }) => {
      if (!lengthComputable) return
      const share = (loaded / total) * 100
      form.style.setProperty("--_lc-upload-progress", String(share))
      const quarter = Math.floor(share / 25) * 25
      if (label && quarter > said) announce(`${label} ${quarter}%`)
      said = Math.max(said, quarter)
    })
    request.addEventListener("load", () => {
      finish()
      resolve(answer(request, url, method))
    })
    request.addEventListener("error", () => {
      finish()
      reject(new TypeError("Failed to fetch"))
    })
    request.addEventListener("abort", () => {
      finish()
      reject(new DOMException("The request was aborted.", "AbortError"))
    })
    signal?.addEventListener("abort", () => request.abort(), { once: true })
    if (label) announce(label)
    form.setAttribute("data-lc-uploading", "")
    form.style.setProperty("--_lc-upload-progress", "0")
    request.send(body)
  })
}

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

// What fetch would have answered: the status, headers and body, with the url the request ended at
// and whether it was redirected, which a Response only gets from the network.
function answer(request, url, method) {
  const headers = new Headers()
  for (const line of request.getAllResponseHeaders().trim().split(/\r?\n/)) {
    const at = line.indexOf(":")
    if (at > 0) headers.append(line.slice(0, at).trim(), line.slice(at + 1).trim())
  }
  const empty = [204, 205, 304].includes(request.status)
  const response = new Response(empty ? null : request.responseText, {
    status: request.status,
    statusText: request.statusText,
    headers,
  })
  Object.defineProperties(response, {
    url: { value: request.responseURL },
    redirected: { value: redirected(request, url, method) },
  })
  return response
}

// XHR can't say a redirect led back to the form's own address; a page answering a write there is one.
function redirected(request, url, method) {
  if (request.responseURL !== new URL(url, location.href).href) return true
  const type = request.getResponseHeader("Content-Type") ?? ""
  return request.status === 200 && !/^(GET|HEAD)$/i.test(method) && /^text\/html/.test(type)
}
