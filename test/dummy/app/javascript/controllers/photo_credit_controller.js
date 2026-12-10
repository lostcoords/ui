import { Controller } from "@hotwired/stimulus"

// Fills the one shared popover for the card whose button opened it, from that button's data.
export default class extends Controller {
  static targets = ["text"]

  fill({ detail: { opener } }) {
    this.textTarget.textContent = opener?.dataset.credit ?? ""
  }
}
