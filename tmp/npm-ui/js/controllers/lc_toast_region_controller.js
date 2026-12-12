import { announce, liveNode } from "../helpers/announce.js"
import { LcController } from "../helpers/controller.js"
import { topModalElement } from "../helpers/dismiss_stack.js"
import { host } from "../helpers/host.js"
import { hidePopover, showPopover } from "../helpers/top_layer.js"

const homes = new WeakMap()
const TOASTS = ":scope > :not(template)"
const LEAVING = ':scope > [data-slot="toast"][data-leaving]'

export default class extends LcController {
  setup() {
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
    this.unwatch = host.watch((element) => element === this.element)
    this.listen(document, "lc:leave", ({ detail }) => {
      if (detail.kind !== "morph" || detail.target !== this.element) return
      for (const toast of this.element.querySelectorAll(LEAVING)) toast.remove()
    })
    if (this.hasToasts) this.raise()
    for (const toast of this.element.querySelectorAll(TOASTS)) this.announce(toast)
  }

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
    this.listen(el, "pointerenter", mouse(true))
    this.listen(el, "pointerleave", mouse(false))
    this.listen(el, "focusin", () => hold("focus", true))
    this.listen(el, "focusout", (e) => el.contains(e.relatedTarget) || hold("focus", false))
    this.listen(
      el,
      "click",
      (event) => {
        if (el.hasAttribute("data-lc-toast-open") || !el.hasAttribute("data-lc-toast-count")) return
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

  measure() {
    this.element.style.setProperty("--_lc-front-inline", `${this.front.offsetWidth}px`)
    this.element.style.setProperty("--_lc-front-block", `${this.front.offsetHeight}px`)
  }

  get hasToasts() {
    return this.element.querySelector(TOASTS) !== null
  }

  teardown() {
    this.observer?.disconnect()
    this.resizer?.disconnect()
    this.unwatch?.()
    hidePopover(this.element)
    if (!this.element.isConnected) this.goHome()
  }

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
