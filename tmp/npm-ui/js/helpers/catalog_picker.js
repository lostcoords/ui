import { LcController } from "./controller.js"
import { closeDialog, openDialog } from "./dialog.js"
import { isDisabled } from "./disabled.js"
import {
  entry,
  fieldKeydown,
  keepStop,
  optionKeydown,
  rank,
  showMatches,
} from "./listbox.js"
import { anchorsWork, place } from "./place.js"
import { navigableItems, rove } from "./roving_focus.js"
import { isSheetViewport, PHONE_QUERY } from "./viewport.js"

const catalogs = new Map()
const MAX_RESULTS = 250
const SECTION_LINE = 8
let pickers = 0

export class CatalogPicker extends LcController {
  static attrs = { catalogUrl: String }
  static on = {
    click: {
      "picker-panel-trigger": "toggle",
      "toggle-group-item": "jumpTo",
      "picker-panel-error": "retry",
    },
    input: { "picker-panel-search-input": "filter" },
    keydown: {
      "picker-panel-search-input": "onSearchKeydown",
      "picker-panel-body": "navigateGrid",
    },
    focusin: { "picker-panel": "focused" },
    pointerover: { "picker-panel": "preview" },
  }

  static optionKey = "value"
  static previewSlots = []

  setup() {
    this.entries = []
    this.onClose = () => this.closed()
    this.defaultPreview = this.previewFields.map((field) => field?.textContent.trim() ?? "")
  }

  teardown() {
    this.closed()
  }

  get trigger() {
    return this.part("picker-panel-trigger")
  }

  get panel() {
    return this.part("picker-panel")
  }

  get body() {
    return this.part("picker-panel-body")
  }

  get searchInput() {
    return this.part("picker-panel-search-input")
  }

  get tabs() {
    return [
      ...(this.part("picker-panel-tabs")?.querySelectorAll('[data-slot="toggle-group-item"]') ??
        []),
    ]
  }

  get results() {
    return this.part("picker-panel-results")
  }

  get resultsGrid() {
    return this.part("picker-panel-results-grid")
  }

  get resultsCount() {
    return this.part("picker-panel-results-count")
  }

  get empty() {
    return this.part("picker-panel-empty")
  }

  get loading() {
    return this.part("picker-panel-loading")
  }

  get error() {
    return this.part("picker-panel-error")
  }

  get status() {
    return this.part("picker-panel-status")
  }

  toggle(event, control = event?.currentTarget) {
    if (isDisabled(control)) return
    event?.preventDefault()
    this.isOpen ? this.close() : this.open(control)
  }

  open(opener) {
    if (this.isOpen) return

    const panel = this.panel
    this.opened = panel
    const anchor = opener instanceof Element ? opener : this.trigger
    const beside = !isSheetViewport()
    panel.toggleAttribute("data-lc-page-scrolls", beside && anchorsWork())
    openDialog(panel, { close: () => this.close() })
    panel.addEventListener("close", this.onClose)
    this.breakpoint = window.matchMedia(PHONE_QUERY)
    this.breakpoint.addEventListener("change", this.onClose)
    if (beside) this.stopPlacing = place(panel, anchor)

    this.syncOptions()
    this.resetPreview()
    this.loadCatalog()
    const typing = !isSheetViewport() && !window.matchMedia("(pointer: coarse)").matches
    if (typing) this.searchInput?.focus({ preventScroll: true })
  }

  close() {
    return this.opened ? closeDialog(this.opened) : Promise.resolve()
  }

  closed() {
    const panel = this.opened
    if (!panel) return false

    this.opened = null
    panel.removeEventListener("close", this.onClose)
    this.breakpoint.removeEventListener("change", this.onClose)
    if (panel.open) panel.close()
    this.stopPlacing?.()
    this.stopPlacing = null
    panel.removeAttribute("data-lc-page-scrolls")
    this.unobserveSections()
    this.resetSearch()
    this.resetPreview()
    return true
  }

  filter() {
    this.applyFilter(this.searchQuery)
  }

  onSearchKeydown(event) {
    fieldKeydown(event, this.allOptions(), {
      first: (key) => {
        const options = this.gridOptions()
        if (key === "Enter") return options[0]
        const top = this.body.getBoundingClientRect().top
        return options.find((item) => item.getBoundingClientRect().bottom > top)
      },
    })
  }

  navigateGrid(event) {
    if (!event.target.matches(this.optionSelector)) return
    optionKeydown(event, this.allOptions(), this.searchInput, { orientation: "grid", flow: "row" })
  }

  focused(event) {
    this.trackGridFocus(event)
    this.preview(event)
  }

  trackGridFocus(event) {
    if (event.target.matches?.(this.optionSelector)) rove(this.allOptions(), event.target)
  }

  syncGridStop() {
    keepStop(this.allOptions())
  }

  gridOptions() {
    return navigableItems(this.allOptions())
  }

  allOptions() {
    return [...this.body.querySelectorAll(this.optionSelector)]
  }

  applyFilter(query) {
    const searching = Boolean(query.trim())
    this.panel.toggleAttribute("data-searching", searching)
    const found = rank(this.entries, query)
    if (searching) {
      const buttons = found.slice(0, MAX_RESULTS).map((option) => this.resultButton(option))
      this.resultsGrid.replaceChildren(...buttons)
      this.resultsCount.textContent = found.length
      this.body.scrollTop = 0
    }
    if (this.results) this.results.hidden = found.length === 0
    const status = this.status
    showMatches(
      { status, empty: this.empty },
      { count: found.length, searching, one: status?.dataset.one, other: status?.dataset.template },
    )
    this.syncGridStop()
  }

  resetSearch() {
    if (this.searchInput) this.searchInput.value = ""
    this.panel.removeAttribute("data-searching")
    this.applyFilter("")
  }

  async loadCatalog() {
    const existing = this.catalogElement
    if (existing) return this.activateCatalog(existing)
    if (this.loadingCatalog || !this.catalogUrl) return

    this.loadingCatalog = true
    this.showLoad("loading")
    try {
      const template = await this.fetchCatalog()
      if (!this.isOpen) return
      if (!template) return this.showLoad("error")

      const catalog = document.createElement("div")
      catalog.className = this.constructor.catalogClass ?? ""
      catalog.dataset.pickerCatalog = ""
      catalog.appendChild(template.content.cloneNode(true))
      if (this.catalogAnchor) this.catalogAnchor.after(catalog)
      else this.listbox.prepend(catalog)
      this.showLoad(null)
      this.activateCatalog(catalog)
    } finally {
      this.loadingCatalog = false
    }
  }

  retry() {
    this.loadCatalog()
  }

  showLoad(state) {
    if (this.loading) this.loading.hidden = state !== "loading"
    if (this.error) this.error.hidden = state !== "error"
  }

  activateCatalog(catalog) {
    if (this.entries.length === 0) this.indexCatalog(catalog)
    this.linkSections()
    this.syncOptions()
    this.observeSections()
    this.applyFilter(this.searchQuery)
  }

  indexCatalog(catalog) {
    const buttons = catalog.querySelectorAll(this.optionSelector)
    this.entries = this.catalogIndex.map((row, i) => ({ ...row, button: buttons[i] }))
  }

  indexOption(button) {
    const key = button.dataset[this.constructor.optionKey]
    return {
      key,
      name: key,
      labels: (button.dataset.searchLabels || "").split("|"),
      search: button.dataset.search || key,
      popular: button.dataset.popular === "true",
    }
  }

  fetchCatalog() {
    const url = this.catalogUrl
    const catalog = catalogs.get(url) ?? {}
    catalogs.set(url, catalog)

    catalog.request ||= fetch(url, { headers: { Accept: "text/html" }, credentials: "same-origin" })
      .then((response) => (response.ok ? response.text() : Promise.reject(response.status)))
      .then((html) => {
        const template = document.createElement("template")
        template.innerHTML = html
        catalog.index = Array.from(
          template.content.querySelectorAll(this.optionSelector),
          (button) => entry(this.indexOption(button)),
        )
        return template
      })
      .catch(() => {
        catalog.request = null
        return null
      })
    return catalog.request
  }

  linkSections() {
    this.sectionPrefix ??= `lc-catalog-picker-${++pickers}`
    for (const section of this.body.querySelectorAll("[data-section]"))
      section.id ||= `${this.sectionPrefix}-${section.dataset.section}`
    for (const tab of this.tabs) {
      const section = this.body.querySelector(`[data-section="${tab.dataset.targetSection}"]`)
      if (section && tab.hasAttribute("href")) tab.setAttribute("href", `#${section.id}`)
    }
  }

  jumpTo(event, tab = event.currentTarget) {
    if (!this.tabs.includes(tab)) return
    event.preventDefault()
    const key = tab.dataset.targetSection
    const section = this.body.querySelector(`[data-section="${key}"]`)
    if (!section) return

    this.body.scrollTop = section.offsetTop
    this.setActiveTab(key)
  }

  observeSections() {
    this.unobserveSections()
    this.crossing = new Set()
    this.bodyResize = new ResizeObserver(() => this.watchSections())
    this.bodyResize.observe(this.body)
  }

  unobserveSections() {
    this.bodyResize?.disconnect()
    this.sectionWatch?.disconnect()
    this.bodyResize = this.sectionWatch = null
    this.watchedHeight = null
  }

  watchSections() {
    const height = this.body.clientHeight
    if (height === this.watchedHeight) return

    this.watchedHeight = height
    this.sectionWatch?.disconnect()
    this.crossing.clear()
    this.sectionWatch = new IntersectionObserver((entries) => this.sectionsCrossed(entries), {
      root: this.body,
      rootMargin: `-${SECTION_LINE}px 0px ${SECTION_LINE - height}px 0px`,
    })
    for (const section of this.sections) this.sectionWatch.observe(section)
  }

  sectionsCrossed(entries) {
    for (const { target, isIntersecting } of entries)
      isIntersecting ? this.crossing.add(target) : this.crossing.delete(target)
    if (this.panel.hasAttribute("data-searching")) return

    const current = this.sections.findLast((section) => this.crossing.has(section))
    if (current) this.setActiveTab(current.dataset.section)
  }

  setActiveTab(key) {
    this.tabs.forEach((tab) => {
      const active = tab.dataset.targetSection === key
      if (active && tab.getAttribute("aria-current") !== "location") {
        tab.setAttribute("aria-current", "location")
        this.revealTab(tab)
      } else if (!active) tab.removeAttribute("aria-current")
    })
  }

  revealTab(tab) {
    for (
      let strip = tab.parentElement;
      strip && strip !== this.panel;
      strip = strip.parentElement
    ) {
      if (strip.scrollWidth <= strip.clientWidth) continue

      const box = tab.getBoundingClientRect()
      const view = strip.getBoundingClientRect()
      if (box.left < view.left) strip.scrollBy({ left: box.left - view.left })
      else if (box.right > view.right) strip.scrollBy({ left: box.right - view.right })
      return
    }
  }

  preview(event) {
    const button = event.target.closest(this.optionSelector)
    if (!button || !this.panel.contains(button)) return

    this.setPreview(this.previewFor(button))
  }

  setPreview(texts) {
    this.previewFields.forEach((field, i) => {
      if (field) field.textContent = texts[i]
    })
  }

  resetPreview() {
    this.setPreview(this.defaultPreview)
  }

  syncOptions() {}

  get isOpen() {
    return Boolean(this.opened?.open)
  }

  get catalogAnchor() {
    return null
  }

  get catalogIndex() {
    return catalogs.get(this.catalogUrl)?.index ?? []
  }

  get listbox() {
    return this.body.querySelector("[role=listbox]") ?? this.body
  }

  get sections() {
    return [...this.body.querySelectorAll("[data-section]")]
  }

  get catalogElement() {
    return this.body?.querySelector("[data-picker-catalog]") ?? null
  }

  get optionSelector() {
    return `button[data-${this.constructor.optionKey}]`
  }

  get previewFields() {
    return this.constructor.previewSlots.map((slot) => this.part(slot))
  }

  get searchQuery() {
    return this.searchInput?.value ?? ""
  }
}
