import { Controller } from "@hotwired/stimulus"

// Stands in for a Turbo Stream that appends a toast to the region.
export default class extends Controller {
  static values = { template: String, region: String }

  show() {
    const template = document.getElementById(this.templateValue)
    document.getElementById(this.regionValue)?.append(template.content.cloneNode(true))
  }

  // What an app's script, or a server's HX-Trigger header, does: lc:toast on the document, text only.
  fire() {
    document.dispatchEvent(
      new CustomEvent("lc:toast", {
        detail: { message: "Copied to the clipboard.", tone: "success" },
      }),
    )
  }
}
