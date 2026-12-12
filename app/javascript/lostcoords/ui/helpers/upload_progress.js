// Upload progress for a form that carries files. Turbo sends a form by fetch, which reports nothing
// of what it uploads, so while a Turbo submission has a file in it the kit sends the request by
// XMLHttpRequest instead and hands Turbo the answer as a Response (the turbo:before-fetch-request
// event's detail.fetchRequest, which Turbo reads in place of its own fetch). Turbo then handles it
// as any other: a Turbo Stream renders, a redirect is visited, a 422 renders the form again, an
// error reaches the kit's request failures. The form carries data-lc-uploading and
// --lc-upload-progress (0 to 100) until the answer arrives, which the kit's stylesheet draws as a
// bar along the form's bottom edge. `import "lostcoords/ui"` loads this once the page has a
// multipart form; calling delegateUploads again does nothing.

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

const carriesFile = (body) =>
  body instanceof FormData && [...body.values()].some((part) => part instanceof File && part.size)

function send(form, url, { method, headers, body, signal }) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    const finish = () => {
      form.removeAttribute("data-lc-uploading")
      form.style.removeProperty("--lc-upload-progress")
    }
    request.open(method, url)
    for (const [name, value] of new Headers(headers)) request.setRequestHeader(name, value)
    request.upload.addEventListener("progress", ({ lengthComputable, loaded, total }) => {
      if (lengthComputable)
        form.style.setProperty("--lc-upload-progress", String((loaded / total) * 100))
    })
    request.addEventListener("load", () => {
      finish()
      resolve(answer(request, url))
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
    form.setAttribute("data-lc-uploading", "")
    form.style.setProperty("--lc-upload-progress", "0")
    request.send(body)
  })
}

// What fetch would have answered: the status, headers and body, with the url the request ended at
// and whether it was redirected, which a Response only gets from the network.
function answer(request, url) {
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
    redirected: { value: request.responseURL !== new URL(url, location.href).href },
  })
  return response
}
