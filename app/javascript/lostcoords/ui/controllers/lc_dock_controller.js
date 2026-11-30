import { Controller } from "@hotwired/stimulus"
import { TEXT_ENTRY } from "lostcoords/ui/helpers/viewport"

// The keyboard takes at least this much of the screen.
const KEYBOARD = 150
const WATCH = 250

// Marks the page (html[data-lc-keyboard-open]) while the on-screen keyboard is open, which hides
// the dock, so it never floats over the field being typed in. A host hides its own bottom chrome
// with the same mark.
//
// Focus alone doesn't say the keyboard is up: swiping it away leaves the field focused and fires
// no focusout, and a hardware keyboard opens nothing. So focus on a text field only starts the
// watch, and the visual viewport is the truth: the keyboard is open while a text field has focus
// and the visual viewport is that much shorter than the layout viewport. While the mark is set it
// is measured again on a timer, since no event is sure to come when the keyboard goes.
//
// This relies on the keyboard shrinking only the visual viewport, the default in every engine.
// interactive-widget=resizes-content, or navigator.virtualKeyboard.overlaysContent, would leave
// the measured inset at zero.
export default class extends Controller {
  connect() {
    this.check = () => this.reconcile()
    this.focused = (event) => {
      if (event.target.matches?.(TEXT_ENTRY)) this.reconcile()
    }
    // The keyboard is still on its way out when focus leaves.
    this.blurred = () => setTimeout(this.check, 100)
    document.addEventListener("focusin", this.focused)
    document.addEventListener("focusout", this.blurred)
    window.visualViewport?.addEventListener("resize", this.check)
    this.reconcile()
  }

  disconnect() {
    document.removeEventListener("focusin", this.focused)
    document.removeEventListener("focusout", this.blurred)
    window.visualViewport?.removeEventListener("resize", this.check)
    this.mark(false)
  }

  reconcile() {
    const typing = document.activeElement?.matches(TEXT_ENTRY)
    const inset = window.innerHeight - (window.visualViewport?.height ?? window.innerHeight)
    this.mark(Boolean(typing) && inset > KEYBOARD)
  }

  mark(open) {
    document.documentElement.toggleAttribute("data-lc-keyboard-open", open)
    if (open) this.watch ||= setInterval(this.check, WATCH)
    else this.watch = clearInterval(this.watch)
  }
}
