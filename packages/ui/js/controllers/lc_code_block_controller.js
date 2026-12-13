import { LcController } from "lostcoords/ui/helpers/controller"

// A long source shows its first lines; the button shows the rest, and so does a copy that failed (the
// text is then selected in place, to copy by hand).
export default class extends LcController {
  static on = { "lc-copy:error": { "": "copyFailed" } }

  toggle() {
    this.setExpanded(!this.element.hasAttribute("data-expanded"))
  }

  copyFailed() {
    this.setExpanded(true)
  }

  setExpanded(expanded) {
    this.element.toggleAttribute("data-expanded", expanded)
    const button = this.element.querySelector('[data-slot="code-block-expand"] button')
    if (!button) return

    button.setAttribute("aria-expanded", String(expanded))
    button.textContent = expanded ? button.dataset.collapseLabel : button.dataset.expandLabel
  }
}
