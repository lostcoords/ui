import { LcController } from "../helpers/controller.js"

export default class extends LcController {
  static attrs = { key: String }

  setup() {
    const saved = Number.parseFloat(this.read())
    if (Number.isFinite(saved)) this.element.scrollTop = saved
    this.reveal(this.element.querySelector('[aria-current="page"]'))
    this.listenToLeaves()
  }

  listenToLeaves() {
    this.listen(document, "lc:leave", ({ detail }) => {
      if (detail.target === document && detail.kind !== "cache") this.store()
    })
  }

  reveal(link) {
    if (!link) return
    const frame = this.element.getBoundingClientRect()
    const box = link.getBoundingClientRect()
    if (box.top >= frame.top && box.bottom <= frame.bottom) return
    this.element.scrollTop += box.top - frame.top - (frame.height - box.height) / 2
  }

  get storageKey() {
    return `lostcoords-ui:scroll:${this.key || this.element.id || "default"}`
  }

  read() {
    try {
      return sessionStorage.getItem(this.storageKey)
    } catch {
      return null
    }
  }

  store() {
    if (!this.element.offsetParent) return
    try {
      sessionStorage.setItem(this.storageKey, String(this.element.scrollTop))
    } catch {}
  }
}
