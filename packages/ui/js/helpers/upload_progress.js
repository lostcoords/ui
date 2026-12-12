// The XMLHttpRequest sender for a form that carries files, which reports what fetch can't: the
// upload's progress. The form carries data-lc-uploading and --_lc-upload-progress (0 to 100) until
// the answer arrives, which the kit's stylesheet draws as a bar along the form's bottom edge, and
// which a screen reader hears at the start, at each quarter and at the end, in the words of a file
// input's data-lc-upload-label. The answer is a Response, so the host handles it as any other. The
// host decides when it sends: hosts/turbo/upload_progress hands it a Turbo submission's request.
import { announce } from "lostcoords/ui/helpers/announce"

export function sendUpload(form, url, { method, body, signal }, headers) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    const finish = () => {
      form.removeAttribute("data-lc-uploading")
      form.style.removeProperty("--_lc-upload-progress")
    }
    request.open(method, url)
    for (const [name, value] of headers) request.setRequestHeader(name, value)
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
