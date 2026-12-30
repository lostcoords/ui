import { LcController } from "lostcoords/ui/helpers/controller"
import { atLeast } from "lostcoords/ui/helpers/viewport"

const TOGGLE = "[data-lc-sidebar-toggle]"

export default class extends LcController {
  setup() {
    this.panel = this.part("sidebar-panel")
    this.workspace = this.part("sidebar-workspace")
    this.drawer = this.element.querySelector(":scope > dialog")
    this.opener = this.workspace.querySelector(TOGGLE)
    this.closer = this.panel.querySelector(TOGGLE)
    if (!this.opener || !this.closer) return

    this.toggles = [this.opener, this.closer]
    this.collapsed ??= this.panel.inert
    this.keepAttributes(this.panel, "inert")
    this.keepAttributes(this.toggles, [
      "aria-expanded",
      "aria-controls",
      "hidden",
      "data-lc-dialog-open",
      "data-lc-dialog-close",
    ])
    for (const button of this.toggles)
      this.listen(button, "click", (event) => {
        if (this.narrow || event.defaultPrevented) return
        this.collapsed = !this.collapsed
        this.sync()
        this.focusToggle()
      })

    if (this.drawer) {
      this.desktop = matchMedia(atLeast("md"))
      this.listen(this.desktop, "change", () => this.layout())
      this.listen(this.drawer, "lc-dialog:open", (event) => {
        if (event.target !== this.drawer) return
        this.panel.scrollTop = this.scroll ?? 0
        this.sync()
      })
      this.listen(this.drawer, "lc-sheet:exit", () => {
        this.scroll = this.panel.scrollTop
      })
      this.listen(this.drawer, "close", () => {
        if (this.narrow) this.sync()
        else this.layout(true)
      })
    }
    this.layout()
  }

  get narrow() {
    return this.drawer && !this.desktop.matches
  }

  // The same nodes keep the app's inputs and selection. A closed dialog has
  // no scroll box, so restore the offset once its content is visible again.
  layout(restoreFocus = false) {
    // Safari and Firefox keep the rest of the page inert during a sheet's exit.
    // Finish moving the panel on close, when the workspace can accept focus.
    if (!this.narrow && this.drawer?.open) {
      this.drawer.close()
      return
    }
    const container = this.narrow ? this.drawer : this.element
    const focused =
      this.panel.contains(document.activeElement) || document.activeElement === this.opener
    if (this.panel.parentElement !== container) {
      if (this.narrow) this.scroll = this.panel.scrollTop
      const before = this.narrow ? null : this.workspace
      if (container.moveBefore) container.moveBefore(this.panel, before)
      else container.insertBefore(this.panel, before)
      if (!this.narrow) this.panel.scrollTop = this.scroll ?? 0
    }

    // Delegate narrow-screen interaction to the existing sheet and dialog stack.
    if (this.narrow) this.opener.setAttribute("data-lc-dialog-open", this.drawer.id)
    else this.opener.removeAttribute("data-lc-dialog-open")
    this.closer.toggleAttribute("data-lc-dialog-close", Boolean(this.narrow))
    this.sync()
    if (restoreFocus || focused) this.focusToggle()
  }

  sync() {
    const controlled = this.narrow ? this.drawer : this.panel
    const expanded = this.narrow ? this.drawer.open : !this.collapsed
    this.panel.inert = !this.narrow && !expanded
    this.opener.hidden = !this.narrow && expanded
    for (const button of this.toggles) {
      button.setAttribute("aria-controls", controlled.id)
      button.setAttribute("aria-expanded", String(expanded))
    }
  }

  focusToggle() {
    const button = this.narrow || this.collapsed ? this.opener : this.closer
    button.focus({ preventScroll: true })
  }
}
