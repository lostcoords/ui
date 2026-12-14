import { announce, liveNode } from "lostcoords/ui/helpers/announce"
import { LcController } from "lostcoords/ui/helpers/controller"
import { topModalElement } from "lostcoords/ui/helpers/dismiss_stack"
import { host } from "lostcoords/ui/helpers/host"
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
export default class extends LcController {
  setup() {
    // A page restored from Turbo's cache can bring the region back inside a dialog that is now closed.
    if (this.element.closest("dialog:not([open])")) return document.body.append(this.element)

    for (const politeness of ["polite", "assertive"]) liveNode(politeness)
    if (this.element.hasAttribute("data-stack")) this.connectStack()
    this.observer = new MutationObserver((records) => {
      this.layout()
      const added = records
        .flatMap((record) => [...record.addedNodes])
        .filter((node) => node instanceof Element && node.localName !== "template")
      if (added.length > 0) this.raise()
      else if (!this.hasToasts) this.lower()
      for (const toast of added) this.announce(toast)
    })
    this.observer.observe(this.element, { childList: true })
    this.listen(document, "lc:modal-change", () => {
      for (const politeness of ["polite", "assertive"]) liveNode(politeness)
      if (this.hasToasts) this.raise()
    })
    // A morph (a refresh after a redirect to the same page) would match a toast that is fading out
    // to the page's new one, alike and without an id, and the new one would leave with it. The
    // morph reaches the region before its toasts, so those leaving go at once.
    this.unwatch = host.watch((element) => element === this.element)
    this.listen(document, "lc:leave", ({ detail }) => {
      if (detail.kind !== "morph" || detail.target !== this.element) return
      for (const toast of this.element.querySelectorAll(LEAVING)) toast.remove()
    })
    if (this.hasToasts) this.raise()
    // Toasts in the page's first HTML, such as a flash.
    for (const toast of this.element.querySelectorAll(TOASTS)) this.announce(toast)
  }

  // A stacked region keeps its toasts apart in time as well as in space: the deck is open while the
  // pointer or focus is in the region or a tap has opened it (touch, where the first tap fans the
  // deck out instead of pressing a toast), and every toast's clock waits while it is.
  connectStack() {
    const el = this.element
    const holds = new Set()
    const hold = (kind, on) => {
      holds[on ? "add" : "delete"](kind)
      const open = holds.size > 0
      if (open === el.hasAttribute("data-lc-toast-open")) return
      el.toggleAttribute("data-lc-toast-open", open)
      el.dispatchEvent(new CustomEvent("lc-toast-region:toggle", { detail: { open } }))
    }
    const mouse = (on) => (event) => event.pointerType === "mouse" && hold("pointer", on)
    // Touch can focus the button and expand the deck before the click arrives.
    let expand = false
    this.listen(el, "pointerdown", (event) => {
      expand =
        event.pointerType === "touch" && !holds.size && el.hasAttribute("data-lc-toast-count")
    })
    this.listen(el, "pointerenter", mouse(true))
    this.listen(el, "pointerleave", mouse(false))
    this.listen(el, "focusin", () => hold("focus", true))
    this.listen(el, "focusout", (e) => el.contains(e.relatedTarget) || hold("focus", false))
    this.listen(
      el,
      "click",
      (event) => {
        const firstTap = expand && event.detail > 0
        expand = false
        if (!firstTap && (holds.size || !el.hasAttribute("data-lc-toast-count"))) return
        event.stopPropagation()
        event.preventDefault()
        hold("tap", true)
      },
      { capture: true },
    )
    this.listen(document, "pointerdown", (e) => el.contains(e.target) || hold("tap", false))
    this.resizer = new ResizeObserver(() => this.measure())
    this.layout()
  }

  // The deck: each toast's depth behind the newest, and how many there are (from two).
  layout() {
    if (!this.element.hasAttribute("data-stack")) return

    const toasts = [...this.element.querySelectorAll(TOASTS)].filter(
      (toast) => !toast.hasAttribute("data-leaving"),
    )
    toasts.reverse().forEach((toast, depth) => toast.style.setProperty("--_lc-depth", depth))
    this.front = toasts[0]
    this.element.toggleAttribute("data-lc-toast-count", toasts.length > 1)
    if (toasts.length > 1) this.element.dataset.lcToastCount = toasts.length
    this.resizer.disconnect()
    if (this.front) this.resizer.observe(this.front)
  }

  // The older toasts take the front one's size, so none shows beyond it.
  measure() {
    this.element.style.setProperty("--_lc-front-inline", `${this.front.offsetWidth}px`)
    this.element.style.setProperty("--_lc-front-block", `${this.front.offsetHeight}px`)
  }

  get hasToasts() {
    return this.element.querySelector(TOASTS) !== null
  }

  // A modal removed right after closing (before its close event) takes the region with it; put
  // the region back in the page.
  teardown() {
    this.observer?.disconnect()
    this.resizer?.disconnect()
    this.unwatch?.()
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
