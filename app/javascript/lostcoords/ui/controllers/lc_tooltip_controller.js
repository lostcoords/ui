import { Controller } from "@hotwired/stimulus"
import { registerDismissable } from "lostcoords/ui/helpers/dismiss_stack"
import { place } from "lostcoords/ui/helpers/place"
import { afterExit, hidePopover, showPopover } from "lostcoords/ui/helpers/top_layer"

// A pointer on its way from the trigger to the tooltip crosses the gap between them.
const CLOSE_DELAY = 100
const OFFSET = 8

// Shows the tooltip in the top layer, beside its trigger, on hover (where there is a pointer that
// hovers) and on keyboard focus. The pointer can move onto the tooltip. Escape hides it before
// any menu or dialog around it, and it then stays hidden until the pointer leaves and focus moves on.
export default class extends Controller {
  static targets = ["content"]

  disconnect() {
    this.close({ immediate: true })
  }

  show(event) {
    clearTimeout(this.closing)
    // A tap makes a mouseenter that no mouseleave follows.
    if (event.type === "mouseenter" && !matchMedia("(hover: hover)").matches) return
    if (event.type === "focusin" && !event.target.matches(":focus-visible")) return
    if (this.release || this.dismissed) return

    const content = this.contentTarget
    showPopover(content)
    const releases = [
      place(content, this.element, { offset: OFFSET }),
      registerDismissable({
        element: this.element,
        close: () => this.dismiss(),
        leave: () => this.leave(),
      }),
    ]
    this.release = ({ immediate }) => {
      this.release = null
      for (const release of releases) release()
      if (immediate) hidePopover(content)
      else afterExit(content, () => hidePopover(content))
    }
  }

  // The pointer has left, or focus has: an Escape is forgotten, and the tooltip closes unless the
  // pointer or focus is back within a moment.
  hide() {
    if (this.shows) return

    this.dismissed = false
    clearTimeout(this.closing)
    this.closing = setTimeout(() => {
      if (!this.shows) this.close()
    }, CLOSE_DELAY)
  }

  // The tooltip is in the top layer, where hovering it does not count as hovering its wrapper.
  get shows() {
    return (
      Boolean(this.element.querySelector(":hover, :focus-visible")) ||
      this.element.matches(":hover")
    )
  }

  dismiss() {
    this.dismissed = true
    this.close({ immediate: true })
  }

  // A cached page must not remember an Escape: the tooltip would stay hidden on the way back.
  leave() {
    this.dismissed = false
    this.close({ immediate: true })
  }

  close({ immediate = false } = {}) {
    clearTimeout(this.closing)
    this.release?.({ immediate })
  }
}
