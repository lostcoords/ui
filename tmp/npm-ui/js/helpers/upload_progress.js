import { announce } from "./announce.js"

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

function redirected(request, url, method) {
  if (request.responseURL !== new URL(url, location.href).href) return true
  const type = request.getResponseHeader("Content-Type") ?? ""
  return request.status === 200 && !/^(GET|HEAD)$/i.test(method) && /^text\/html/.test(type)
}
