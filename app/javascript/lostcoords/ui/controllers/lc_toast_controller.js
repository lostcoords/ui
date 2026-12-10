import { Controller } from "@hotwired/stimulus"

// A toast leaves by itself after its timeout (0 stays until closed). The clock stops while the
// pointer or focus is on the toast and while the tab is hidden. What is left of it is kept on the
// element, so a toast moved with its region (into a modal dialog and back) carries on from there.
export default class extends Controller {
  static values = { timeout: Number }

  connect() {
    // One toast at a time: a new one replaces the last.
    for (const sibling of this.element.parentElement?.children || []) {
      if (sibling !== this.element)
        this.application.getControllerForElementAndIdentifier(sibling, "lc-toast")?.dismiss()
    }

    this.pause = () => this.stop()
    this.resume = () => this.start()
    this.visibility = () => (document.hidden ? this.stop() : this.start())
    this.element.addEventListener("mouseenter", this.pause)
    this.element.addEventListener("mouseleave", this.resume)
    this.element.addEventListener("focusin", this.pause)
    this.element.addEventListener("focusout", this.resume)
    document.addEventListener("visibilitychange", this.visibility)
    if (!document.hidden) this.start()
  }

  disconnect() {
    this.stop()
    this.element.removeEventListener("mouseenter", this.pause)
    this.element.removeEventListener("mouseleave", this.resume)
    this.element.removeEventListener("focusin", this.pause)
    this.element.removeEventListener("focusout", this.resume)
    document.removeEventListener("visibilitychange", this.visibility)
  }

  get remaining() {
    return Number(this.element.dataset.lcToastRemaining ?? this.timeoutValue)
  }

  start() {
    if (this.timer || this.timeoutValue === 0 || this.element.hasAttribute("data-leaving")) return
    if (this.element.matches(":hover, :focus-within")) return

    this.startedAt = performance.now()
    this.timer = setTimeout(() => this.dismiss(), this.remaining)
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
