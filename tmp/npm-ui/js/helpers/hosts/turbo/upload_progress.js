import { Turbo } from "@hotwired/turbo-rails"
import { carriesFile } from "../../requests.js"
import { sendUpload } from "../../upload_progress.js"

document.addEventListener("turbo:before-fetch-request", (event) => {
  const form = event.target
  const { fetchOptions, url, fetchRequest } = event.detail
  if (fetchRequest || !(form instanceof HTMLFormElement) || !carriesFile(fetchOptions.body)) return
  event.detail.fetchRequest = {
    response: sendUpload(form, url, fetchOptions, turboHeaders(url, fetchOptions.headers)),
  }
})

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
