import { Controller } from "@hotwired/stimulus"
import { keepThroughMorph } from "lostcoords/ui/helpers/morph"

// Marks the header data-scrolled once the page has scrolled, which shows its glass. The server
// never renders the mark, so a refresh's morph leaves it alone.
export default class extends Controller {
  connect() {
    this.release = keepThroughMorph(this.element, ["data-scrolled"])
    this.scroll()
  }

  disconnect() {
    this.release()
  }

  // An open modal pins the body, so scrollY reads 0 until it closes; the header keeps the
  // state it had rather than fading the glass out behind the dialog.
  scroll() {
    if (document.body.dataset.modalScrollLock === "true") return
    this.element.toggleAttribute("data-scrolled", window.scrollY > 8)
  }
}
