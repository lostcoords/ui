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

  // The page doesn't scroll behind a modal, so the header keeps the state it had.
  scroll() {
    if (document.documentElement.hasAttribute("data-lc-scroll-lock")) return
    this.element.toggleAttribute("data-scrolled", window.scrollY > 8)
  }
}
