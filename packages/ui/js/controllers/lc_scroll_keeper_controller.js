import { LcController } from "lostcoords/ui/helpers/controller"

// Keeps a scroll container's position across visits and reloads, such as
// a sidebar that every page renders again. Positions live in sessionStorage
// under the key value, so containers that share a key share a position.
// The current link scrolls into view whenever the restored position leaves it out of the frame.
export default class extends LcController {
  static attrs = { key: String }

  setup() {
    this.listenToLeaves()
    const saved = Number.parseFloat(this.read())
    if (Number.isFinite(saved)) {
      this.element.scrollTop = saved
      this.reveal()
    } else {
      // Reveal after layout and before paint, unless the user scrolled first.
      this.firstLayout = new ResizeObserver(() => {
        this.firstLayout.disconnect()
        if (!this.element.scrollTop) this.reveal()
      })
      this.firstLayout.observe(this.element)
    }
  }

  teardown() {
    this.firstLayout?.disconnect()
  }

  // Not at the page's snapshot (kind cache): a visit to an address on the same page (an anchor) takes
  // one and renders nothing, and reading the layout there forces it for no reason.
  listenToLeaves() {
    this.listen(document, "lc:leave", ({ detail }) => {
      if (detail.target === document && detail.kind !== "cache") this.store()
    })
  }

  // scrollIntoView would also scroll the page, so only the container moves.
  reveal() {
    const link = this.element.querySelector('[aria-current="page"]')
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
    // A hidden container reports 0 and would overwrite the visible one's position.
    if (!this.element.offsetParent) return
    try {
      sessionStorage.setItem(this.storageKey, String(this.element.scrollTop))
    } catch {}
  }
}
