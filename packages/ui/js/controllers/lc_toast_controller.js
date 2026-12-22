import { LcController } from "lostcoords/ui/helpers/controller"

// A toast leaves by itself after its timeout (0 stays until closed). The clock stops while the
// pointer or focus is on the toast (or a stacked region is open) and while the tab is hidden. What is left of it is kept on the
// element, so a toast moved with its region (into a modal dialog and back) carries on from there.
// A press anywhere closes a toast, but not one with an undo, which a stray press would lose; that
// one closes by its close button, or as its undo submits.
export default class extends LcController {
  static attrs = { timeout: Number }
  static on = {
    click: { "": "press", "toast-close": "dismiss" },
    submit: { "toast-undo": "dismiss" },
    pointerenter: { "": "pointerEnters" },
    pointerleave: { "": "pointerLeaves" },
    focusin: { "": "stop" },
    focusout: { "": "start" },
  }

  setup() {
    // One toast at a time: a new one replaces the last, unless the region stacks them.
    this.region = this.element.parentElement
    if (!this.region?.hasAttribute("data-stack")) {
      for (const sibling of this.region?.children || []) {
        if (sibling !== this.element)
          this.application.getControllerForElementAndIdentifier(sibling, "lc-toast")?.dismiss()
      }
    }

    this.listen(document, "visibilitychange", () => (document.hidden ? this.stop() : this.start()))
    // The clock also waits while a stacked region is fanned out.
    if (this.region)
      this.listen(this.region, "lc-toast-region:toggle", (event) =>
        event.detail.open ? this.stop() : this.start(),
      )
    if (!document.hidden) this.start()
  }

  teardown() {
    this.stop()
  }

  press(event) {
    // A request owns its Retry until the answer comes back.
    if (event.target.closest("[data-lc-request-retry]")) return
    if (!this.part("toast-undo")) this.dismiss()
  }

  get remaining() {
    return Number(this.element.dataset.lcToastRemaining ?? this.timeout)
  }

  start() {
    if (this.timer || this.timeout === 0 || this.element.hasAttribute("data-leaving")) return
    // A tap leaves :hover on the toast until another is tapped, so only a pointer that hovers counts.
    if (this.element.matches(":focus-within, [data-lc-toast-open] > *")) return
    if (matchMedia("(hover: hover)").matches && this.element.matches(":hover")) return

    this.startedAt = performance.now()
    this.timer = setTimeout(() => this.dismiss(), this.remaining)
  }

  pointerEnters(event) {
    if (event.pointerType === "mouse") this.stop()
  }

  pointerLeaves(event) {
    if (event.pointerType === "mouse") this.start()
  }

  stop() {
    if (!this.timer) return

    clearTimeout(this.timer)
    this.timer = null
    this.element.dataset.lcToastRemaining = Math.max(
      0,
      this.remaining - (performance.now() - this.startedAt),
    )
  }

  // Removes the toast once it has faded out, unless a morph has made it another toast meanwhile.
  dismiss() {
    const toast = this.element
    if (toast.hasAttribute("data-leaving")) return

    this.stop()
    toast.setAttribute("data-leaving", "")
    Promise.allSettled(toast.getAnimations().map((animation) => animation.finished)).then(() => {
      if (toast.hasAttribute("data-leaving")) toast.remove()
    })
  }
}
