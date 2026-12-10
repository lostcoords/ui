import { Controller } from "@hotwired/stimulus"

// Stands in for the server, which renders a new available_at after each resend: each press asks
// for another 30 seconds.
export default class extends Controller {
  static values = { seconds: { type: Number, default: 30 } }

  restart() {
    if (this.element.getAttribute("aria-disabled") === "true") return
    this.element.dataset.lcAvailableAt = Date.now() + this.secondsValue * 1000
  }
}
