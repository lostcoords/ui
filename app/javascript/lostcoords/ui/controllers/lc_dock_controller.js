import { Controller } from "@hotwired/stimulus"
import { watchKeyboard } from "lostcoords/ui/helpers/keyboard"

// Hides the dock while the on-screen keyboard is open (helpers/keyboard).
export default class extends Controller {
  connect() {
    this.release = watchKeyboard()
  }

  disconnect() {
    this.release()
  }
}
