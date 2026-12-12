import { Controller } from "@hotwired/stimulus"
import { announce, liveNode } from "lostcoords/ui/helpers/announce"
import { topModalElement } from "lostcoords/ui/helpers/dismiss_stack"
import { hidePopover, showPopover } from "lostcoords/ui/helpers/top_layer"

// Where each region lives in the page, while it sits in a modal dialog.
const homes = new WeakMap()
// The region's toasts. A region that reports requests also holds their toasts' <template>.
const TOASTS = ":scope > :not(template)"
const LEAVING = ':scope > [data-slot="toast"][data-leaving]'

// Shows the region in the top layer while it holds toasts, so no sticky header, sheet or dialog
// paints over them; each new toast, and each dialog that opens, raises it again. A modal dialog
// makes the rest of the page inert, so while one is open the region moves inside it, which keeps
// its toasts clickable, and moves back when it closes.
export default class extends Controller {
  connect() {
    // A page restored from Turbo's cache can bring the region back inside a dialog that is now closed.
    if (this.element.closest("dialog:not([open])")) return document.body.append(this.element)

    for (const politeness of ["polite", "assertive"]) liveNode(politeness)
    this.observer = new MutationObserver((records) => {
      const added = records
        .flatMap((record) => [...record.addedNodes])
        .filter((node) => node instanceof Element && node.localName !== "template")
      if (added.length > 0) this.raise()
      else if (!this.hasToasts) this.lower()
      for (const toast of added) this.announce(toast)
    })
    this.observer.observe(this.element, { childList: true })
    this.raiseAgain = () => {
      for (const politeness of ["polite", "assertive"]) liveNode(politeness)
      if (this.hasToasts) this.raise()
    }
    document.addEventListener("lc:modal-change", this.raiseAgain)
    // A morph (a refresh after a redirect to the same page) would match a toast that is fading out
    // to the page's new one, alike and without an id, and the new one would leave with it. The
    // morph reaches the region before its toasts, so those leaving go at once.
    this.dropLeaving = ({ target }) => {
      if (target !== this.element) return
      for (const toast of this.element.querySelectorAll(LEAVING)) toast.remove()
    }
    this.element.addEventListener("turbo:before-morph-element", this.dropLeaving)
    if (this.hasToasts) this.raise()
    // Toasts in the page's first HTML, such as a flash.
    for (const toast of this.element.querySelectorAll(TOASTS)) this.announce(toast)
  }

  get hasToasts() {
    return this.element.querySelector(TOASTS) !== null
  }

  // A modal removed right after closing (before its close event) takes the region with it; put
  // the region back in the page.
  disconnect() {
    this.observer?.disconnect()
    document.removeEventListener("lc:modal-change", this.raiseAgain)
    this.element.removeEventListener("turbo:before-morph-element", this.dropLeaving)
    hidePopover(this.element)
    if (!this.element.isConnected) this.goHome()
  }

  // A destructive toast interrupts; the rest wait their turn. A toast is announced once, however
  // often its region moves, with its hint after the message ("Undo is available.").
  announce(toast) {
    if (toast.hasAttribute("data-lc-toast-announced")) return

    toast.setAttribute("data-lc-toast-announced", "")
    const message =
      toast.querySelector("[data-slot=toast-message]")?.textContent.trim() ??
      toast.textContent.trim()
    const text = [message, toast.dataset.lcToastHint].filter(Boolean).join(" ")
    announce(text, toast.classList.contains("lc-toast--destructive") ? "assertive" : "polite")
  }

  raise() {
    const modal = topModalElement()
    if (modal && !modal.contains(this.element)) return this.moveInto(modal)

    hidePopover(this.element)
    showPopover(this.element)
  }

  lower() {
    hidePopover(this.element)
    this.goHome()
  }

  // Moving the region reconnects this controller, which raises it again.
  moveInto(modal) {
    if (!homes.has(this.element))
      homes.set(this.element, { parent: this.element.parentNode, next: this.element.nextSibling })
    const region = this.element
    modal.addEventListener("close", () => this.goHome(region), { once: true })
    modal.append(region)
  }

  goHome(region = this.element) {
    const home = homes.get(region)
    if (!home) return

    homes.delete(region)
    const parent = home.parent.isConnected ? home.parent : document.body
    parent.insertBefore(region, home.next?.parentNode === parent ? home.next : null)
  }
}
