import { Controller } from "@hotwired/stimulus"
import { closeDialog, openDialog } from "lostcoords/ui/helpers/dialog"
import { isDisabled } from "lostcoords/ui/helpers/disabled"
import { place } from "lostcoords/ui/helpers/place"
import { navigableItems, navigate, rove } from "lostcoords/ui/helpers/roving_focus"
import { isSheetViewport, PHONE_QUERY } from "lostcoords/ui/helpers/viewport"

const catalogs = new Map()
const MAX_RESULTS = 250
let pickers = 0

// A picker over a catalog too long to render with the page: a trigger opens lc_picker_panel, a
// modal dialog (a sheet on phones, beside the trigger from sm up), and the catalog arrives as
// HTML from catalogUrl, once per URL for every picker on the page. It searches the catalog,
// follows its sections with the tabs and moves through the options as one listbox. A subclass
// says what an option is (optionKey), builds a result (resultButton) and marks the chosen one
// (syncOptions).
export class CatalogPicker extends Controller {
  static targets = [
    "trigger",
    "panel",
    "body",
    "searchInput",
    "tab",
    "results",
    "resultsGrid",
    "resultsCount",
    "empty",
    "loading",
    "error",
    "status",
  ]
  static values = { catalogUrl: String }

  static optionKey = "value"
  static previewTargets = []

  connect() {
    this.entries = []
    this.onBodyScroll = this.onBodyScroll.bind(this)
    this.onClose = () => this.closed()
    this.defaultPreview = this.previewFields.map((field) => field?.textContent.trim() ?? "")
  }

  disconnect() {
    this.closed()
  }

  toggle(event) {
    if (isDisabled(event?.currentTarget)) return
    event?.preventDefault()
    this.isOpen ? this.close() : this.open(event?.currentTarget)
  }

  // opener: what the panel opens beside, the trigger unless another control asks.
  open(opener) {
    if (this.isOpen) return

    const panel = this.panelTarget
    this.panel = panel
    const anchor = opener instanceof Element ? opener : this.triggerTarget
    openDialog(panel, { close: () => this.close() })
    panel.addEventListener("close", this.onClose)
    // Across the breakpoint the panel is another thing in another place, so it closes.
    this.breakpoint = window.matchMedia(PHONE_QUERY)
    this.breakpoint.addEventListener("change", this.onClose)
    if (!isSheetViewport()) this.stopPlacing = place(panel, anchor)

    this.syncOptions()
    this.resetPreview()
    this.loadCatalog()
    // A phone or a touch screen keeps focus on the panel, so the keyboard stays down until the
    // field is tapped.
    const typing = !isSheetViewport() && !window.matchMedia("(pointer: coarse)").matches
    if (typing && this.hasSearchInputTarget) this.searchInputTarget.focus({ preventScroll: true })
  }

  // Settles once the panel has left.
  close() {
    return this.panel ? closeDialog(this.panel) : Promise.resolve()
  }

  closed() {
    const panel = this.panel
    if (!panel) return

    this.panel = null
    panel.removeEventListener("close", this.onClose)
    this.breakpoint.removeEventListener("change", this.onClose)
    if (panel.open) panel.close()
    this.stopPlacing?.()
    this.stopPlacing = null
    panel.style.left = ""
    panel.style.top = ""
    delete panel.dataset.placed
    this.unobserveSections()
    this.resetSearch()
    this.resetPreview()
  }

  filter() {
    this.applyFilter(this.searchQuery)
  }

  // Arrow Down leaves the search for the first option in view; Enter picks
  // the best match.
  onSearchKeydown(event) {
    if (event.isComposing || event.keyCode === 229) return

    if (event.key === "ArrowDown") {
      const top = this.bodyTarget.getBoundingClientRect().top
      const option = this.gridOptions().find((item) => item.getBoundingClientRect().bottom > top)
      if (!option) return
      event.preventDefault()
      rove(this.allOptions(), option)
      option.focus()
    } else if (event.key === "Enter" && this.searchQuery) {
      const first = this.gridOptions()[0]
      if (!first) return
      event.preventDefault()
      first.click()
    }
  }

  // The options are one listbox and one Tab stop, each an option marked aria-selected when it is the
  // value. Choosing one (click, Enter, Space) picks it, so arrows move without choosing: through a
  // grid that flows in rows, across section breaks. Arrow Up from the top row returns to the search
  // field.
  navigateGrid(event) {
    if (!event.target.matches(this.optionSelector)) return

    const options = this.gridOptions()
    const option = navigate(event, options, { orientation: "grid", flow: "row" })
    if (option) {
      rove(this.allOptions(), option)
      return
    }
    if (event.key === "ArrowUp" && this.hasSearchInputTarget && !event.defaultPrevented) {
      event.preventDefault()
      this.searchInputTarget.focus()
    }
  }

  // Keeps the Tab stop on the option focus last landed on.
  trackGridFocus(event) {
    if (event.target.matches?.(this.optionSelector)) rove(this.allOptions(), event.target)
  }

  syncGridStop() {
    const options = this.allOptions()
    const stop = this.gridStop(options)
    rove(options, stop)
  }

  gridStop(options = this.allOptions()) {
    const visible = (option) => option.getClientRects().length > 0
    return (
      options.find((option) => option.getAttribute("tabindex") === "0" && visible(option)) ||
      options.find(
        (option) => option.getAttribute("aria-selected") === "true" && visible(option),
      ) ||
      options.find(visible) ||
      null
    )
  }

  gridOptions() {
    return navigableItems(this.allOptions())
  }

  allOptions() {
    return [...this.bodyTarget.querySelectorAll(this.optionSelector)]
  }

  applyFilter(query) {
    const normalizedQuery = query.toString().trim().toLocaleLowerCase()
    this.panelTarget.toggleAttribute("data-searching", !!normalizedQuery)

    if (!normalizedQuery) {
      if (this.hasResultsTarget) this.resultsTarget.hidden = true
      if (this.hasEmptyTarget) this.emptyTarget.hidden = true
      this.announce("")
      this.syncGridStop()
      return
    }

    const matches = []
    for (const entry of this.entries) {
      const score = this.score(entry, normalizedQuery)
      if (score > 0) matches.push({ entry, score })
    }
    matches.sort(
      (a, b) =>
        b.score - a.score ||
        Number(b.entry.popular) - Number(a.entry.popular) ||
        a.entry.name.length - b.entry.name.length,
    )

    const buttons = matches.slice(0, MAX_RESULTS).map(({ entry }) => this.resultButton(entry))
    this.resultsGridTarget.replaceChildren(...buttons)
    this.resultsCountTarget.textContent = matches.length
    this.resultsTarget.hidden = matches.length === 0
    if (this.hasEmptyTarget) this.emptyTarget.hidden = matches.length > 0
    const found = this.hasStatusTarget ? this.statusTarget.dataset.template : ""
    const none = this.hasEmptyTarget ? this.emptyTarget.textContent.trim() : ""
    this.announce(matches.length ? found.replace("%{count}", matches.length) : none)
    this.bodyTarget.scrollTop = 0
    this.syncGridStop()
  }

  // Says how many options a search found, for someone who can't see the grid change.
  announce(text) {
    if (this.hasStatusTarget) this.statusTarget.textContent = text
  }

  score(entry, query) {
    let score = 0
    if (entry.name === query || entry.labels.includes(query)) score = 100
    else if (entry.name.startsWith(query)) score = 80
    else if (entry.labels.some((label) => label.startsWith(query))) score = 65
    else if (entry.words.some((word) => word.startsWith(query))) score = 50
    else if (entry.search.includes(query)) score = 20

    if (score > 0 && entry.popular) score += 30
    return score
  }

  resetSearch() {
    if (this.hasSearchInputTarget) this.searchInputTarget.value = ""
    this.panelTarget.removeAttribute("data-searching")
    if (this.hasResultsTarget) this.resultsTarget.hidden = true
    if (this.hasEmptyTarget) this.emptyTarget.hidden = true
    this.announce("")
  }

  // The catalog is fetched once and cloned into each picker that opens. While it loads the body
  // shows a spinner; a failed load says so and offers to try again.
  async loadCatalog() {
    const existing = this.catalogElement
    if (existing) return this.activateCatalog(existing)
    if (this.loadingCatalog || !this.hasCatalogUrlValue) return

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
    if (this.hasLoadingTarget) this.loadingTarget.hidden = state !== "loading"
    if (this.hasErrorTarget) this.errorTarget.hidden = state !== "error"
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
    const search = (button.dataset.search || key).toLocaleLowerCase()
    return {
      key,
      name: key.toLocaleLowerCase(),
      labels: (button.dataset.searchLabels || "").toLocaleLowerCase().split("|").filter(Boolean),
      search,
      words: search.split(/\s+/).filter(Boolean),
      popular: button.dataset.popular === "true",
    }
  }

  // Resolves to the catalog's template, or null when it couldn't be loaded; a failed load is
  // forgotten, so the next open asks again.
  fetchCatalog() {
    const url = this.catalogUrlValue
    const catalog = catalogs.get(url) ?? {}
    catalogs.set(url, catalog)

    catalog.request ||= fetch(url, { headers: { Accept: "text/html" }, credentials: "same-origin" })
      .then((response) => (response.ok ? response.text() : Promise.reject(response.status)))
      .then((html) => {
        const template = document.createElement("template")
        template.innerHTML = html
        catalog.index = Array.from(
          template.content.querySelectorAll(this.optionSelector),
          (button) => this.indexOption(button),
        )
        return template
      })
      .catch(() => {
        catalog.request = null
        return null
      })
    return catalog.request
  }

  // A tab that is a link points at its section. The catalog is one template for every picker on the
  // page, so each picker gives its sections ids of its own once they are in place.
  linkSections() {
    this.sectionPrefix ??= `lc-catalog-picker-${++pickers}`
    for (const section of this.bodyTarget.querySelectorAll("[data-section]"))
      section.id ||= `${this.sectionPrefix}-${section.dataset.section}`
    for (const tab of this.hasTabTarget ? this.tabTargets : []) {
      const section = this.bodyTarget.querySelector(`[data-section="${tab.dataset.targetSection}"]`)
      if (section && tab.hasAttribute("href")) tab.setAttribute("href", `#${section.id}`)
    }
  }

  // A tab may be a link to its section (a nav toggle group): the body scrolls, the page does not.
  jumpTo(event) {
    event.preventDefault()
    const key = event.currentTarget.dataset.targetSection
    const section = this.bodyTarget.querySelector(`[data-section="${key}"]`)
    if (!section) return

    this.bodyTarget.scrollTop = section.offsetTop
    this.setActiveTab(key)
  }

  observeSections() {
    this.unobserveSections()
    this.bodyTarget.addEventListener("scroll", this.onBodyScroll, { passive: true })
    this.updateActiveSectionFromScroll()
  }

  unobserveSections() {
    if (this.hasBodyTarget) this.bodyTarget.removeEventListener("scroll", this.onBodyScroll)
    if (this.scrollFrame) window.cancelAnimationFrame(this.scrollFrame)
    this.scrollFrame = null
  }

  onBodyScroll() {
    if (this.scrollFrame) return

    this.scrollFrame = window.requestAnimationFrame(() => {
      this.scrollFrame = null
      this.updateActiveSectionFromScroll()
    })
  }

  updateActiveSectionFromScroll() {
    if (!this.hasBodyTarget || this.panelTarget.hasAttribute("data-searching")) return

    const scrollTop = this.bodyTarget.scrollTop
    const sections = Array.from(this.bodyTarget.querySelectorAll("[data-section]")).filter(
      (section) => section.offsetParent !== null,
    )
    if (sections.length === 0) return

    const current =
      sections.findLast((section) => section.offsetTop <= scrollTop + 8) || sections[0]
    this.setActiveTab(current.dataset.section)
  }

  setActiveTab(key) {
    if (!this.hasTabTarget) return
    this.tabTargets.forEach((tab) => {
      const active = tab.dataset.targetSection === key
      if (active && tab.getAttribute("aria-current") !== "location") {
        tab.setAttribute("aria-current", "location")
        this.revealTab(tab)
      } else if (!active) tab.removeAttribute("aria-current")
    })
  }

  // On a narrow screen the tabs scroll sideways: the current one is brought into view, sideways
  // only, as the body scrolls through the sections.
  revealTab(tab) {
    for (
      let strip = tab.parentElement;
      strip && strip !== this.panelTarget;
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
    if (!button || !this.panelTarget.contains(button)) return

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
    return Boolean(this.panel?.open)
  }

  get catalogAnchor() {
    return null
  }

  get catalogIndex() {
    return catalogs.get(this.catalogUrlValue)?.index ?? []
  }

  // The options are one listbox (role="listbox" in the body); its sections are groups.
  get listbox() {
    return this.bodyTarget.querySelector("[role=listbox]") ?? this.bodyTarget
  }

  get catalogElement() {
    return this.hasBodyTarget ? this.bodyTarget.querySelector("[data-picker-catalog]") : null
  }

  get optionSelector() {
    return `button[data-${this.constructor.optionKey}]`
  }

  get previewFields() {
    return this.constructor.previewTargets.map((name) => this.targets.find(name))
  }

  get searchQuery() {
    return this.hasSearchInputTarget ? this.searchInputTarget.value : ""
  }
}
