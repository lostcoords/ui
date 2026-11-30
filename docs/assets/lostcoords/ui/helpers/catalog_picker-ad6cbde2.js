import { holdDocumentScroll } from "lostcoords/ui/helpers/dismiss_stack"
import { FloatingPanel } from "lostcoords/ui/helpers/floating_panel"
import { inertOutside } from "lostcoords/ui/helpers/focus"
import { navigableItems, navigate, rove } from "lostcoords/ui/helpers/roving_focus"
import { SHEET_TIMING, sheetDuration } from "lostcoords/ui/helpers/sheet_motion"
import { hideTopLayer, showTopLayer, supportsTopLayer } from "lostcoords/ui/helpers/top_layer"
import { isSheetViewport } from "lostcoords/ui/helpers/viewport"

const catalogs = new Map()
const MAX_RESULTS = 250
let pickers = 0

export class CatalogPicker extends FloatingPanel {
  static targets = [
    "body",
    "searchInput",
    "empty",
    "tabs",
    "tab",
    "results",
    "resultsGrid",
    "resultsCount",
    "preview",
  ]
  static values = { catalogUrl: String }

  static optionKey = "value"
  static previewTargets = []

  connect() {
    super.connect()
    this.entries = []
    this.onBodyScroll = this.onBodyScroll.bind(this)
    // Tab out of the desktop panel closes it; moving to its own trigger doesn't.
    this.closeOnFocusOut = (event) => {
      if (event.relatedTarget && !this.element.contains(event.relatedTarget)) this.close()
    }
    this.defaultPreview = this.previewFields.map((field) => field?.textContent.trim() ?? "")
  }

  disconnect() {
    this.releaseScroll?.()
    this.removeSheetGuard()
    this.disconnectObserver()
    super.disconnect()
  }

  show() {
    this.popoverTarget.hidden = false
    super.show()
    this.syncOptions()
    this.resetPreview()
    this.loadPopover()

    if (this.isSheet) {
      this.showSheet()
      this.releaseScroll ??= holdDocumentScroll()
      this.addSheetGuard()
      this.holdPage()
    } else {
      this.resetPopoverPosition()
      this.positionPopover()
      this.popoverTarget.addEventListener("focusout", this.closeOnFocusOut)
      this.focusSearch()
    }
  }

  // The phone sheet blocks the page, so it is a modal dialog: the rest of the page is inert and
  // focus moves to the sheet itself, which keeps the on-screen keyboard down until a field is
  // tapped. Closing hands focus back to the opener (FloatingPanel#closeNow).
  holdPage() {
    const sheet = this.popoverTarget
    sheet.setAttribute("aria-modal", "true")
    if (!sheet.hasAttribute("tabindex")) sheet.setAttribute("tabindex", "-1")
    this.releasePage = inertOutside(sheet)
    sheet.focus({ preventScroll: true })
  }

  releaseHeldPage() {
    this.releasePage?.()
    this.releasePage = null
    this.popoverTarget.removeAttribute("aria-modal")
  }

  close() {
    if (!this.isOpen || this.sheetClosing) return
    this.sheetClosing = true
    this.slideSheetOut(() => {
      this.sheetClosing = false
      this.closeNow()
    })
  }

  hide() {
    this.releaseHeldPage()
    this.popoverTarget.removeEventListener("focusout", this.closeOnFocusOut)
    this.popoverTarget.style.transition = ""
    this.popoverTarget.style.transform = ""
    super.hide()
  }

  afterClose() {
    this.hideSheet()
    this.removeSheetGuard()
    this.releaseScroll?.()
    this.releaseScroll = null
    this.resetPopoverPosition()
    this.resetSearch()
    this.resetPreview()
    this.disconnectObserver()
  }

  // Slid out from JS so the close animates on every path (backdrop tap, Escape,
  // selection) and in browsers that don't honor the CSS `allow-discrete` close.
  slideSheetOut(done) {
    const pop = this.popoverTarget
    const { duration, transition, offscreen } = this.sheetMotion

    if (
      !this.isSheet ||
      !duration ||
      !this.supportsPopover ||
      !pop.matches(":popover-open") ||
      this.alreadySlidOff(pop)
    ) {
      done()
      return
    }

    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      pop.removeEventListener("transitionend", onEnd)
      done()
    }
    const onEnd = (event) => {
      if (event.target === pop && event.propertyName === "transform") finish()
    }

    pop.addEventListener("transitionend", onEnd)
    pop.style.transition = transition
    window.requestAnimationFrame(() => {
      pop.style.transform = offscreen
    })
    window.setTimeout(finish, duration + 100)
  }

  runAfterSheetClose(fn) {
    const delay = this.isSheet && this.supportsPopover ? this.sheetMotion.settle : 0
    delay ? window.setTimeout(fn, delay) : fn()
  }

  alreadySlidOff(pop) {
    const transform = window.getComputedStyle(pop).transform
    if (transform === "none") return false
    try {
      return new DOMMatrixReadOnly(transform).m42 > 8
    } catch {
      return false
    }
  }

  showSheet() {
    if (this.popoverTarget.getAttribute("popover") !== "manual")
      this.popoverTarget.setAttribute("popover", "manual")
    showTopLayer(this.popoverTarget)
  }

  hideSheet() {
    if (this.supportsPopover) hideTopLayer(this.popoverTarget)
    else this.popoverTarget.hidden = true
  }

  // A non-modal popover's ::backdrop doesn't block input, so a tap in the dimmed
  // area would activate whatever sits behind the sheet. Swallow it and close.
  addSheetGuard() {
    this.sheetGuard = (event) => {
      if (this.popoverTarget.contains(event.target)) return
      event.stopPropagation()
      if (event.type === "click") {
        event.preventDefault()
        this.close()
      }
    }
    document.addEventListener("pointerdown", this.sheetGuard, true)
    document.addEventListener("click", this.sheetGuard, true)
  }

  removeSheetGuard() {
    if (!this.sheetGuard) return
    document.removeEventListener("pointerdown", this.sheetGuard, true)
    document.removeEventListener("click", this.sheetGuard, true)
    this.sheetGuard = null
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
    this.popoverTarget.toggleAttribute("data-searching", !!normalizedQuery)

    if (!normalizedQuery) {
      if (this.hasResultsTarget) this.resultsTarget.hidden = true
      if (this.hasEmptyTarget) this.emptyTarget.hidden = true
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
    this.bodyTarget.scrollTop = 0
    this.syncGridStop()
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

  focusSearch() {
    if (!this.hasSearchInputTarget) return

    window.requestAnimationFrame(() => {
      if (this.isOpen) this.searchInputTarget.focus({ preventScroll: true })
    })
  }

  resetSearch() {
    if (this.hasSearchInputTarget) this.searchInputTarget.value = ""
    this.popoverTarget.removeAttribute("data-searching")
    if (this.hasResultsTarget) this.resultsTarget.hidden = true
    if (this.hasEmptyTarget) this.emptyTarget.hidden = true
  }

  async loadPopover() {
    const existing = this.catalogElement
    if (existing) {
      this.activateCatalog(existing)
      return
    }
    if (this.loadingCatalog || !this.hasCatalogUrlValue) return

    this.loadingCatalog = true
    try {
      await this.fetchCatalog()
      const template = catalogs.get(this.catalogUrlValue)?.template
      if (!template || !this.isOpen) return

      const catalog = document.createElement("div")
      catalog.className = this.constructor.catalogClass
      catalog.dataset.pickerCatalog = ""
      catalog.appendChild(template.content.cloneNode(true))

      if (this.catalogAnchor) {
        this.catalogAnchor.insertAdjacentElement("afterend", catalog)
      } else {
        this.listbox.prepend(catalog)
      }

      this.activateCatalog(catalog)
    } finally {
      this.loadingCatalog = false
    }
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
    const index = catalogs.get(this.catalogUrlValue)?.index || []
    this.entries = index.map((row, i) => ({ ...row, button: buttons[i] }))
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

  preloadCatalog() {
    if (!this.hasCatalogUrlValue || catalogs.has(this.catalogUrlValue)) return

    catalogs.set(this.catalogUrlValue, {})
    const preload = () => this.fetchCatalog()

    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(preload, { timeout: 2500 })
    } else {
      window.setTimeout(preload, 1200)
    }
  }

  fetchCatalog() {
    const url = this.catalogUrlValue
    const catalog = catalogs.get(url) || {}
    catalogs.set(url, catalog)

    catalog.request ||= fetch(url, {
      headers: { Accept: "text/html" },
      credentials: "same-origin",
    })
      .then((response) => (response.ok ? response.text() : null))
      .then((html) => {
        if (!html) return
        const template = document.createElement("template")
        template.innerHTML = html
        catalog.index = Array.from(
          template.content.querySelectorAll(this.optionSelector),
          (button) => this.indexOption(button),
        )
        catalog.template = template
      })
      .catch(() => {})
      // A failed load is forgotten, so the next open asks again.
      .finally(() => {
        if (!catalog.template) catalog.request = null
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
    this.disconnectObserver()
    this.bodyTarget.addEventListener("scroll", this.onBodyScroll, { passive: true })
    this.updateActiveSectionFromScroll()
  }

  disconnectObserver() {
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
    if (!this.hasBodyTarget || this.popoverTarget.hasAttribute("data-searching")) return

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
      if (active) tab.setAttribute("aria-current", "true")
      else tab.removeAttribute("aria-current")
      if (active) tab.scrollIntoView({ block: "nearest", inline: "nearest" })
    })
  }

  preview(event) {
    const button = event.target.closest(this.optionSelector)
    if (!button || !this.popoverTarget.contains(button)) return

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

  get catalogAnchor() {
    return null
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

  get sheetMotion() {
    const duration = sheetDuration()
    return {
      duration,
      settle: duration,
      transition: `transform ${SHEET_TIMING}`,
      offscreen: "translateY(var(--lc-sheet-offscreen))",
    }
  }

  get isSheet() {
    return isSheetViewport()
  }

  get lifts() {
    return this.liftValue && !this.isSheet
  }

  get supportsPopover() {
    return supportsTopLayer()
  }

  get searchQuery() {
    return this.hasSearchInputTarget ? this.searchInputTarget.value : ""
  }
}
