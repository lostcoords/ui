import { Controller } from "@hotwired/stimulus"

// Stands in for the server that keeps the theme, which the static docs don't have. While the
// example is on the page, a PATCH to its url: answers 204 after a moment and the line under the
// switcher says what the server received; every other request goes on to the real fetch.
export default class extends Controller {
  static targets = ["received"]
  static values = { url: String, delay: { type: Number, default: 400 } }

  connect() {
    const native = window.fetch
    this.wrapper = (input, init = {}) => {
      const url = new URL(input instanceof Request ? input.url : input, location.href)
      if (url.pathname !== this.urlValue || init.method !== "PATCH")
        return native.call(window, input, init)
      const choice = init.body.get("theme")
      return new Promise((resolve) => setTimeout(resolve, this.delayValue)).then(() => {
        this.receivedTarget.textContent = `PATCH ${this.urlValue}  theme=${choice}`
        return new Response(null, { status: 204 })
      })
    }
    window.fetch = this.wrapper
    this.native = native
  }

  disconnect() {
    if (window.fetch === this.wrapper) window.fetch = this.native
  }
}
