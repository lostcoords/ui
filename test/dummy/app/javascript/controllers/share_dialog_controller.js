import { Controller } from "@hotwired/stimulus"

// Listen on this page’s share control, never on the next page. The open dialog owns its
// feedback. If it closed during the write, only the surviving page reports the result.
export default class extends Controller {
  static targets = ["failure"]
  static values = { region: String }

  connect() {
    this.idle = this.element.querySelector('[data-slot="copy"]').cloneNode(true)
  }

  result({ target, type }) {
    if (!this.element.isConnected || target.closest("dialog[open]:not([data-closing])")) return
    // Reopening must not replay the hidden status or reveal a previous manual-copy field.
    target.replaceWith(this.idle.cloneNode(true))
    if (type === "lc-copy:error") {
      document.getElementById(this.regionValue).append(this.failureTarget.content.cloneNode(true))
    } else {
      document.dispatchEvent(
        new CustomEvent("lc:toast", { detail: { message: "Link copied", tone: "success" } }),
      )
    }
  }
}
