import { LcController } from "lostcoords/ui/helpers/controller"
import { closeDialog, openDialog } from "lostcoords/ui/helpers/dialog"
import { isDisabled } from "lostcoords/ui/helpers/disabled"
import {
  entry,
  fieldKeydown,
  keepStop,
  optionKeydown,
  rank,
  showMatches,
} from "lostcoords/ui/helpers/listbox"
import { anchorsWork, place } from "lostcoords/ui/helpers/place"
import { navigableItems, rove } from "lostcoords/ui/helpers/roving_focus"
import { isSheetViewport, PHONE_QUERY } from "lostcoords/ui/helpers/viewport"

const catalogs = new Map()
const MAX_RESULTS = 250
// A section is current once its top is this far under the top of the body.
const SECTION_LINE = 8
let pickers = 0

// A picker over a catalog too long to render with the page: a trigger opens lc_picker_panel, a
// modal dialog (a sheet on phones, beside the trigger from sm up), and the catalog arrives as
// HTML from catalogUrl, once per URL for every picker on the page. It searches the catalog,
// follows its sections with the tabs and moves through the options as one listbox. A subclass
// says what an option is (optionKey), builds a result (resultButton) and marks the chosen one
// (syncOptions).
export class CatalogPicker extends LcController {
  static attrs = { catalogUrl: String }
  // The parts are slots: a subclass's markup carries them, and its own actions on top of these
  // would run twice. The panel and its body have theirs from lc_picker_panel, and a tab is a
  // toggle group item (lc_toggle_group_item) in the panel's tabs.
  static on = {
    click: {
      "picker-panel-trigger": "toggle",
      "toggle-group-item": "jumpTo",
      "picker-panel-error": "retry",
    },
    input: { "picker-panel-search-input": "filter" },
    compositionend: { "picker-panel-search-input": "filter" },
    keydown: {
      "picker-panel-search-input": "onSearchKeydown",
      "picker-panel-body": "navigateGrid",
    },
    focusin: { "picker-panel": "focused" },
    pointerover: { "picker-panel": "preview" },
  }

  static optionKey = "value"
  // The slots of the fields that show the option under the pointer, in the order previewFor gives
  // their texts.
  static previewSlots = []

  setup() {
    this.entries = []
    this.onClose = () => this.closed()
    this.defaultPreview = this.previewFields.map((field) => field?.textContent.trim() ?? "")
  }

  teardown() {
    this.closed()
  }

  // The parts, by slot (null when the markup has none), for a subclass to read.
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

  // control: the button pressed, when the event was heard above it.
  toggle(event, control = event?.currentTarget) {
    if (isDisabled(control)) return
    event?.preventDefault()
    this.isOpen ? this.close() : this.open(control)
  }

  // opener: what the panel opens beside, the trigger unless another control asks.
  open(opener) {
    if (this.isOpen) return

    const panel = this.panel
    this.opened = panel
    const anchor = opener instanceof Element ? opener : this.trigger
    // From sm up the panel is tied to its trigger in CSS where it can be, and the page scrolls
    // behind it as it would behind a menu; a sheet, or a panel placed once, holds the page still.
    const beside = !isSheetViewport()
    panel.toggleAttribute("data-lc-page-scrolls", beside && anchorsWork())
    openDialog(panel, { close: () => this.close() })
    panel.addEventListener("close", this.onClose)
    // Across the breakpoint the panel is another thing in another place, so it closes.
    this.breakpoint = window.matchMedia(PHONE_QUERY)
    this.breakpoint.addEventListener("change", this.onClose)
    if (beside) this.stopPlacing = place(panel, anchor)

    this.syncOptions()
    this.resetPreview()
    this.loadCatalog()
    // A phone or a touch screen keeps focus on the panel, so the keyboard stays down until the
    // field is tapped.
    const typing = !isSheetViewport() && !window.matchMedia("(pointer: coarse)").matches
    if (typing) this.searchInput?.focus({ preventScroll: true })
  }

  // Settles once the panel has left.
  close() {
    return this.opened ? closeDialog(this.opened) : Promise.resolve()
  }

  // Returns whether a panel was open: false when there was nothing to close.
  closed() {
    const panel = this.opened
    if (!panel) return false

    this.opened = null
    panel.removeEventListener("close", this.onClose)
    this.breakpoint.removeEventListener("change", this.onClose)
    if (panel.open) panel.close()
    // place() clears the panel's place once its exit has run, so it leaves from where it was.
    this.stopPlacing?.()
    this.stopPlacing = null
    panel.removeAttribute("data-lc-page-scrolls")
    this.unobserveSections()
    this.resetSearch()
    this.resetPreview()
    return true
  }

  filter(event) {
    if (!event.isComposing) this.applyFilter(event.target.value)
  }

  // The search field and the options are one list (helpers/listbox): Arrow Down leaves the field
  // for the first option in view, Enter picks the best match. The options flow in rows across
  // section breaks; choosing one (click, Enter, Space) picks it, so arrows move without choosing.
  onSearchKeydown(event) {
    if (event.key !== "ArrowDown" && event.key !== "Enter") return
    const all = this.allOptions()
    fieldKeydown(event, all, {
      first: (key) => {
        const options = this.gridOptions(all)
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

  // Keeps the Tab stop on the option focus last landed on.
  trackGridFocus(event) {
    if (event.target.matches?.(this.optionSelector)) rove(this.allOptions(), event.target)
  }

  syncGridStop() {
    keepStop(this.allOptions())
  }

  gridOptions(options = this.allOptions()) {
    return navigableItems(options)
  }

  allOptions() {
    return [...this.body.querySelectorAll(this.optionSelector)]
  }

  applyFilter(query) {
    // A catalog can arrive mid-conversion. Remember only committed text.
    this.searchQuery = query
    if (!this.catalogElement) return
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

  // The catalog is fetched once and cloned into each picker that opens. While it loads the body
  // shows a spinner; a failed load says so and offers to try again.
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
    this.applyFilter(this.searchQuery ?? "")
  }

  // The index is built once per catalog as it arrives; each picker adds its own buttons.
  indexCatalog(catalog) {
    const buttons = catalog.querySelectorAll(this.optionSelector)
    this.entries = this.catalogIndex.map((row, i) => ({ ...row, button: buttons[i] }))
  }

  // What an option is found by (helpers/listbox entry()): its key, the |-separated
  // data-search-labels and the words of data-search.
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

  // Resolves to the catalog's template, or null when it couldn't be loaded; a failed load is
  // forgotten, so the next open asks again.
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

  // A tab that is a link points at its section. The catalog is one template for every picker on the
  // page, so each picker gives its sections ids of its own once they are in place.
  linkSections() {
    this.sectionPrefix ??= `lc-catalog-picker-${++pickers}`
    for (const section of this.body.querySelectorAll("[data-section]"))
      section.id ||= `${this.sectionPrefix}-${section.dataset.section}`
    for (const tab of this.tabs) {
      const section = this.body.querySelector(`[data-section="${tab.dataset.targetSection}"]`)
      if (section && tab.hasAttribute("href")) tab.setAttribute("href", `#${section.id}`)
    }
  }

  // A tab may be a link to its section (a nav toggle group): the body scrolls, the page does not.
  jumpTo(event, tab = event.currentTarget) {
    if (!this.tabs.includes(tab)) return
    event.preventDefault()
    const key = tab.dataset.targetSection
    const section = this.body.querySelector(`[data-section="${key}"]`)
    if (!section) return

    this.body.scrollTop = section.offsetTop
    this.setActiveTab(key)
  }

  // The current section is the one across a line SECTION_LINE under the top of the body; at the
  // seam of two, the lower. The sections follow on from each other, so that is the last whose top
  // has passed the line. The browser says when a section crosses it: an IntersectionObserver whose
  // root is the line, which a ResizeObserver keeps at the body's height. So neither opening nor
  // scrolling measures the sections.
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

  // From the ResizeObserver, once layout is done, so the height costs nothing to read.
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

  // On a narrow screen the tabs scroll sideways: the current one is brought into view, sideways
  // only, as the body scrolls through the sections.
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

  // The options are one listbox (role="listbox" in the body); its sections are groups.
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
}
