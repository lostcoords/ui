import { LcController } from "../helpers/controller.js"

export default class extends LcController {
  static attrs = { timeout: Number }
  static on = {
    click: { "": "press", "toast-close": "dismiss" },
    submit: { "toast-undo": "dismiss" },
    mouseenter: { "": "stop" },
    mouseleave: { "": "start" },
    focusin: { "": "stop" },
    focusout: { "": "start" },
  }

  setup() {
    this.region = this.element.parentElement
    if (!this.region?.hasAttribute("data-stack")) {
      for (const sibling of this.region?.children || []) {
        if (sibling !== this.element)
          this.application.getControllerForElementAndIdentifier(sibling, "lc-toast")?.dismiss()
      }
    }

    this.listen(document, "visibilitychange", () => (document.hidden ? this.stop() : this.start()))
    if (this.region)
      this.listen(this.region, "lc-toast-region:toggle", (event) =>
        event.detail.open ? this.stop() : this.start(),
      )
    if (!document.hidden) this.start()
  }

  teardown() {
    this.stop()
  }

  press() {
    if (!this.part("toast-undo")) this.dismiss()
  }

  get remaining() {
    return Number(this.element.dataset.lcToastRemaining ?? this.timeout)
  }

  start() {
    if (this.timer || this.timeout === 0 || this.element.hasAttribute("data-leaving")) return
    if (this.element.matches(":hover, :focus-within, [data-lc-toast-open] > *")) return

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
