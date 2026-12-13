import { Controller } from "@hotwired/stimulus"
import { resolveTheme, setTheme } from "lostcoords/ui/helpers/theme"

const PALETTE_KEY = "lostcoords-ui:palette"
const HOST_KEY = "lostcoords-ui:host"

export default class extends Controller {
  static targets = [
    "theme",
    "token",
    "palette",
    "paletteStatus",
    "tokenFilter",
    "tokenCount",
    "filterableToken",
    "host",
  ]

  connect() {
    this.onStorage = (event) => {
      if (event.key === PALETTE_KEY || event.key === null) this.applyPalette(event.newValue)
    }
    window.addEventListener("storage", this.onStorage)
    this.onHost = (event) => {
      if (event.key === HOST_KEY || event.key === null) this.showHost(event.newValue)
    }
    window.addEventListener("storage", this.onHost)
    // The kit keeps the theme (lc_theme_script in the layout); the header's button follows it.
    this.onTheme = () => this.showTheme()
    document.addEventListener("lc-theme:change", this.onTheme)
    this.applyPalette(localStorage.getItem(PALETTE_KEY))
    this.showTheme()
    this.showHost(document.documentElement.dataset.host)
  }

  disconnect() {
    window.removeEventListener("storage", this.onStorage)
    window.removeEventListener("storage", this.onHost)
    document.removeEventListener("lc-theme:change", this.onTheme)
  }

  // An example's form goes nowhere, unless a request-demo answers it in place of a server.
  preventExampleSubmit(event) {
    const form = event.target
    if (!form.closest("[data-example-preview]") || form.method === "dialog") return
    if (!form.closest('[data-controller~="request-demo"]')) event.preventDefault()
  }

  // The host, Rails or TypeScript, for every page: kept for the next visit and shown by the stylesheet
  // (<html data-host>). The header's switch and each example's tabs both come here. A tab that was pressed
  // is in the host that just hid, so the same tab in the host that shows takes its place on screen and
  // keeps the focus.
  chooseHost({ params: { host }, currentTarget }) {
    const top = currentTarget.getBoundingClientRect().top
    const panel = currentTarget.closest("[data-host-panel]")
    try {
      localStorage.setItem(HOST_KEY, host)
    } catch {}
    // The picker, and a page that was opened with ?host=, keep the address in step, without a history entry.
    const url = new URL(location.href)
    if (url.searchParams.has("host") || currentTarget.matches('input[type="radio"]')) {
      url.searchParams.set("host", host)
      history.replaceState(history.state, "", url)
    }
    const root = document.documentElement
    root.style.overflowAnchor = "none"
    this.showHost(host)
    const peer = panel?.parentElement?.querySelector(
      `[data-host-panel="${host}"] [data-host-choice="${host}"]`,
    )
    if (peer) {
      window.scrollBy(0, peer.getBoundingClientRect().top - top)
      peer.focus({ preventScroll: true })
    }
    requestAnimationFrame(() => root.style.removeProperty("overflow-anchor"))
  }

  // Arrow keys, Home and End move between a block's tabs; the tab reached is pressed, as a click would.
  tabKeys(event) {
    const keys = { ArrowLeft: -1, ArrowRight: 1, Home: "first", End: "last" }
    if (!(event.key in keys)) return
    const tabs = [...event.currentTarget.parentElement.querySelectorAll('[role="tab"]')]
    const step = keys[event.key]
    const from = tabs.indexOf(event.currentTarget)
    const next =
      step === "first"
        ? tabs[0]
        : step === "last"
          ? tabs.at(-1)
          : tabs[(from + step + tabs.length) % tabs.length]
    event.preventDefault()
    next.click()
  }

  showHost(value) {
    const host = value === "typescript" ? "typescript" : "rails"
    document.documentElement.dataset.host = host
    for (const input of this.hostTargets) input.checked = input.dataset.host === host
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
