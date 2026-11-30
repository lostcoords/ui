import { Controller } from "@hotwired/stimulus"
import { topModalElement } from "lostcoords/ui/helpers/dismiss_stack"
import { hidePopover, showPopover } from "lostcoords/ui/helpers/top_layer"

// Where each region lives in the page, while it sits in a modal dialog.
const homes = new WeakMap()
const ANNOUNCE_DELAY = 100

// A live region is only reliable if it is already on the page when its text changes, stays put
// and is never hidden. So the toasts are announced through two hidden nodes of their own, one
// polite and one assertive, which a refresh's morph leaves alone.
function liveNode(politeness) {
  const id = `lc-toast-live-${politeness}`
  let node = document.getElementById(id)
  if (!node) {
    node = Object.assign(document.createElement("div"), { id, className: "lc-sr-only" })
    node.setAttribute("aria-live", politeness)
    node.setAttribute("aria-atomic", "true")
    node.setAttribute("data-turbo-permanent", "")
  }
  // A modal dialog makes the rest of the page inert, live regions included.
  const parent = topModalElement() ?? document.body
  if (node.parentElement !== parent) parent.append(node)
  return node
}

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
        .filter((node) => node instanceof Element)
      if (added.length > 0) this.raise()
      else if (this.element.childElementCount === 0) this.lower()
      for (const toast of added) this.announce(toast)
    })
    this.observer.observe(this.element, { childList: true })
    this.raiseAgain = () => {
      for (const politeness of ["polite", "assertive"]) liveNode(politeness)
      if (this.element.childElementCount > 0) this.raise()
    }
    document.addEventListener("lc:modalchange", this.raiseAgain)
    if (this.element.childElementCount > 0) this.raise()
    // Toasts in the page's first HTML, such as a flash.
    for (const toast of this.element.children) this.announce(toast)
  }

  // A modal removed right after closing (before its close event) takes the region with it; put
  // the region back in the page.
  disconnect() {
    this.observer?.disconnect()
    document.removeEventListener("lc:modalchange", this.raiseAgain)
    hidePopover(this.element)
    if (!this.element.isConnected) this.goHome()
  }

  // A destructive toast interrupts; the rest wait their turn. A toast is announced once, however
  // often its region moves.
  announce(toast) {
    if (toast.hasAttribute("data-lc-toast-announced")) return

    toast.setAttribute("data-lc-toast-announced", "")
    const text =
      toast.querySelector("[data-slot=toast-message]")?.textContent.trim() ??
      toast.textContent.trim()
    setTimeout(() => {
      const node = liveNode(
        toast.classList.contains("lc-toast--destructive") ? "assertive" : "polite",
      )
      node.textContent = ""
      requestAnimationFrame(() => {
        node.textContent = text
      })
    }, ANNOUNCE_DELAY)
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
