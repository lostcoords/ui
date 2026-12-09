import { Controller } from "@hotwired/stimulus"
import { openDialog } from "lostcoords/ui/helpers/dialog"
import { isDisabled } from "lostcoords/ui/helpers/disabled"

// Opens a dialog. One whose body is a Turbo frame fetches it on open and reloads it on every
// open, so what it shows is never staler than the page that opened it. A context dialog
// or an anchored one (data-lc-dialog-context) opens beside the control that opened it.
//
// Any element on the page with data-lc-dialog-open="<the dialog's id>" opens it too, as
// popovertarget opens a popover: a menu option, a button far away, a link in a toast. One click
// listener on the document serves every dialog on the page, however many there are.
const dialogs = new Set()

function openFromElsewhere(event) {
  const opener = event.target.closest?.("[data-lc-dialog-open]")
  if (!opener) return
  const id = opener.getAttribute("data-lc-dialog-open")
  // The first dialog connected with that id opens, as when each had a listener of its own.
  for (const controller of [...dialogs]) {
    if (event.defaultPrevented) return
    if (!controller.hasDialogTarget || controller.dialogTarget.id !== id) continue
    controller.open({ currentTarget: opener, preventDefault: () => event.preventDefault() })
  }
}

export default class extends Controller {
  static targets = ["dialog", "frame"]

  connect() {
    if (!dialogs.size) document.addEventListener("click", openFromElsewhere)
    dialogs.add(this)
  }

  disconnect() {
    dialogs.delete(this)
    if (!dialogs.size) document.removeEventListener("click", openFromElsewhere)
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
    const anchor = dialog.hasAttribute("data-lc-dialog-context")
      ? this.anchorFor(event?.currentTarget)
      : null
    this.unregister = openDialog(dialog, { anchor })
  }

  // Beside the control pressed, unless it is going from the screen (an option in a menu or
  // popover, which closes as the dialog opens): then beside the dialog's own trigger, if it shows.
  anchorFor(opener) {
    const shown = (element) => element?.getClientRects().length > 0
    const panel = opener?.closest?.('[data-slot="menu"], [data-slot="popover"]')
    if (shown(opener) && !panel) return opener
    const own = [...this.element.querySelectorAll('[data-action~="lc-dialog#open"]')].find(shown)
    return own ?? null
  }

  close() {
    if (this.dialogTarget.open) this.dialogTarget.close()
  }
}
