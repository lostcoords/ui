import { Controller } from "@hotwired/stimulus"

// A block's preview follows the docs page: inside the page's frame it copies the page's theme and
// palette as they change; opened on its own, lc_theme_script keeps the theme and this the palette.
export default class extends Controller {
  connect() {
    this.sync = this.sync.bind(this)
    if (window.parent !== window) {
      this.parentTheme = new MutationObserver(this.sync)
      this.parentTheme.observe(window.parent.document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme", "data-palette"],
      })
    }
    window.addEventListener("storage", this.sync)
    this.sync()
  }

  disconnect() {
    this.parentTheme?.disconnect()
    window.removeEventListener("storage", this.sync)
  }

  sync() {
    const root = document.documentElement
    if (window.parent !== window) {
      const parent = window.parent.document.documentElement
      for (const attribute of ["data-theme", "data-palette"]) {
        const value = parent.getAttribute(attribute)
        if (value === null) root.removeAttribute(attribute)
        else root.setAttribute(attribute, value)
      }
      return
    }
    const palette = localStorage.getItem("lostcoords-ui:palette")
    if (palette && palette !== "original") root.dataset.palette = palette
    else delete root.dataset.palette
  }
}
