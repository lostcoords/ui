import { Controller } from "@hotwired/stimulus"
import { resolveTheme, setTheme } from "lostcoords/ui/helpers/theme"

const PALETTE_KEY = "lostcoords-ui:palette"
const RENDERER_KEY = "lostcoords-ui:renderer"

export default class extends Controller {
  static targets = [
    "theme",
    "token",
    "palette",
    "paletteStatus",
    "tokenFilter",
    "tokenCount",
    "filterableToken",
  ]

  connect() {
    this.onStorage = (event) => {
      if (event.key === PALETTE_KEY || event.key === null) this.applyPalette(event.newValue)
    }
    window.addEventListener("storage", this.onStorage)
    this.onRenderer = (event) => {
      if (event.key === RENDERER_KEY || event.key === null) this.showRenderer(event.newValue)
    }
    window.addEventListener("storage", this.onRenderer)
    // The kit keeps the theme (lc_theme_script in the layout); the header's button follows it.
    this.onTheme = () => this.showTheme()
    document.addEventListener("lc-theme:change", this.onTheme)
    this.applyPalette(localStorage.getItem(PALETTE_KEY))
    this.showTheme()
  }

  disconnect() {
    window.removeEventListener("storage", this.onStorage)
    window.removeEventListener("storage", this.onRenderer)
    document.removeEventListener("lc-theme:change", this.onTheme)
  }

  // An example's form goes nowhere, unless a request-demo answers it in place of a server.
  preventExampleSubmit(event) {
    const form = event.target
    if (!form.closest("[data-example-preview]") || form.method === "dialog") return
    if (!form.closest('[data-controller~="request-demo"]')) event.preventDefault()
  }

  // The examples' spelling, ERB or TSX, for every example on every page: kept for the next visit and
  // shown by the stylesheet. The switch the reader pressed is in the spelling that just hid, so the
  // same switch in the one that shows takes its place on screen and keeps the focus.
  chooseRenderer({ params: { renderer }, currentTarget }) {
    const top = currentTarget.getBoundingClientRect().top
    const panel = currentTarget.closest("[data-renderer-panel]")
    try {
      localStorage.setItem(RENDERER_KEY, renderer)
    } catch {}
    const root = document.documentElement
    root.style.overflowAnchor = "none"
    this.showRenderer(renderer)
    const peer = panel?.parentElement?.querySelector(
      `[data-renderer-panel="${renderer}"] [data-renderer-choice="${renderer}"]`,
    )
    if (peer) {
      window.scrollBy(0, peer.getBoundingClientRect().top - top)
      peer.focus({ preventScroll: true })
    }
    requestAnimationFrame(() => root.style.removeProperty("overflow-anchor"))
  }

  showRenderer(renderer) {
    if (renderer === "tsx") document.documentElement.dataset.renderer = "tsx"
    else delete document.documentElement.dataset.renderer
  }

  toggleTheme() {
    setTheme(resolveTheme() === "dark" ? "light" : "dark")
  }

  choosePalette({ detail: { id } }) {
    localStorage.setItem(PALETTE_KEY, id)
    const selected = this.applyPalette(id)
    this.paletteStatusTarget.textContent = `${selected.dataset.paletteName} palette applied.`
  }

  applyPalette(value) {
    const selected =
      this.paletteTargets.find((choice) => choice.value === value) || this.paletteTargets[0]
    if (selected.value === "original") delete document.documentElement.dataset.palette
    else document.documentElement.dataset.palette = selected.value
    for (const choice of this.paletteTargets)
      choice.setAttribute("aria-current", String(choice === selected))
    document
      .getElementById("palette-picker-trigger")
      .setAttribute("aria-label", `Color palette: ${selected.dataset.paletteName}`)
    this.readTokens()
    return selected
  }

  save(event) {
    event.preventDefault()
    event.currentTarget.querySelector("[data-save-status]").hidden = false
  }

  showTheme() {
    const dark = document.documentElement.dataset.theme === "dark"
    for (const button of this.themeTargets) {
      button.setAttribute("aria-pressed", String(dark))
      button.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme")
    }
    this.readTokens()
  }

  readTokens() {
    const style = getComputedStyle(document.documentElement)
    for (const row of this.tokenTargets) {
      const value = style.getPropertyValue(row.dataset.token).trim()
      const swatch = row.querySelector("[data-token-swatch]")
      row.querySelector("[data-token-value]").textContent = value || "Not set"
      swatch.hidden = !CSS.supports("color", value)
      swatch.style.setProperty("--swatch", value)
    }
    this.filterTokens()
  }

  filterTokens() {
    if (!this.hasTokenFilterTarget) return

    const query = this.tokenFilterTarget.value.trim().toLowerCase()
    let visible = 0
    for (const row of this.filterableTokenTargets) {
      row.hidden = !row.textContent.toLowerCase().includes(query)
      if (!row.hidden) visible += 1
    }
    for (const group of this.element.querySelectorAll("#foundation-token-table tbody")) {
      const heading = group.querySelector(
        ":scope > tr:not([data-showcase-target~='filterableToken'])",
      )
      const rows = [...group.querySelectorAll("[data-showcase-target~='filterableToken']")]
      const hasMatches = rows.some((row) => !row.hidden)
      if (heading) heading.hidden = !hasMatches
    }
    this.tokenCountTarget.textContent = `${visible} of ${this.filterableTokenTargets.length} tokens`
  }
}
