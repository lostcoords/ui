import { Controller } from "@hotwired/stimulus"
import { openDialog } from "lostcoords/ui/helpers/dialog"
import { isDisabled } from "lostcoords/ui/helpers/disabled"

// Opens a dialog. One whose body is a Turbo frame fetches it on open and reloads it on every
// open, so what it shows is never staler than the page that opened it. A context dialog
// (data-lc-dialog-context) opens beside the control that opened it.
export default class extends Controller {
  static targets = ["dialog", "frame"]

  disconnect() {
    this.unregister?.()
  }

  open(event) {
    if (isDisabled(event?.currentTarget)) return
    event?.preventDefault()
    if (this.hasFrameTarget) {
      if (this.frameTarget.src) this.frameTarget.reload()
      else this.frameTarget.src = this.frameTarget.dataset.src
    }
    const dialog = this.dialogTarget
    const anchor = dialog.hasAttribute("data-lc-dialog-context") ? event?.currentTarget : null
    this.unregister = openDialog(dialog, { anchor })
  }

  close() {
    if (this.dialogTarget.open) this.dialogTarget.close()
  }
}
