import { Controller } from "@hotwired/stimulus"

// Stands in for a server, which the static docs don't have. Each Turbo request from inside the
// element waits `delay` milliseconds, then gets the answer the form or frame that sent it names in
// data-request-demo-answer: "ok" (a frame loads its page, a form gets an empty Turbo Stream),
// "server" (a 503) or "network" (no answer at all). Everything after that is Turbo's and the kit's.
export default class extends Controller {
  static values = { delay: { type: Number, default: 800 } }

  connect() {
    this.answer = (event) => {
      const source = event.target.closest("[data-request-demo-answer]")
      if (!source || !this.element.contains(source)) return
      const { url, fetchOptions } = event.detail
      const wait = new Promise((resolve) => setTimeout(resolve, this.delayValue))
      event.detail.fetchRequest = {
        response: wait.then(() => respond(source.dataset.requestDemoAnswer, url, fetchOptions)),
      }
    }
    this.element.addEventListener("turbo:before-fetch-request", this.answer)
  }

  disconnect() {
    this.element.removeEventListener("turbo:before-fetch-request", this.answer)
  }
}

function respond(answer, url, fetchOptions) {
  if (answer === "network") return Promise.reject(new TypeError("Failed to fetch"))
  if (answer === "server")
    return new Response("<p>Service unavailable</p>", {
      status: 503,
      headers: { "Content-Type": "text/html" },
    })
  if (fetchOptions.method === "GET") return fetch(url, { headers: fetchOptions.headers })
  return new Response("", { headers: { "Content-Type": "text/vnd.turbo-stream.html" } })
}
