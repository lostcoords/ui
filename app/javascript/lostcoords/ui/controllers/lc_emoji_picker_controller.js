import { CatalogPicker } from "lostcoords/ui/helpers/catalog_picker"

const TONE_MODIFIERS = ["", "\u{1F3FB}", "\u{1F3FC}", "\u{1F3FD}", "\u{1F3FE}", "\u{1F3FF}"]
const TONE_STORAGE_KEY = "lostcoords_ui:lc-emoji-picker:tone"
const REACH = ["pointerenter", "touchstart", "focusin"]
// The events the picker's parts answer, each heard once on the picker (see heard()).
const HEARD = ["click", "change", "input", "keydown", "focusin", "pointerover", "lc-menu:choose"]
// One reset listener for every picker on the page.
const connected = new Set()
document.addEventListener("reset", (event) => {
  for (const picker of connected) picker.formReset(event)
})

function option(emoji, name, selected) {
  const button = document.createElement("button")
  button.type = "button"
  button.dataset.emoji = emoji
  button.dataset.searchName = name
  button.title = name
  button.textContent = emoji
  button.setAttribute("role", "option")
  button.tabIndex = -1
  button.setAttribute("aria-label", name)
  button.setAttribute("aria-selected", String(selected))
  return button
}

// The value is the checked radio of the field's name: a quick choice, or the one hidden radio that
// carries an emoji picked from the panel. So the form posts, resets and validates it natively. The
// trigger shows that picked emoji and, beside quick choices, is pressed while it is the value. A
// choice dispatches lc-emoji-picker:change with { value }, and a native change on the radio.
export default class extends CatalogPicker {
  static targets = ["custom", "recent", "previewEmoji", "previewName", "tone", "toneGlyph"]
  static values = {
    autoSubmit: Boolean,
    recentLimit: { type: Number, default: 12 },
    recentScope: String,
  }

  static optionKey = "emoji"
  static previewTargets = ["previewEmoji", "previewName"]

  // A field, not set in connect: an outlet's owner may set the value before this connects.
  names = new Map()

  connect() {
    super.connect()
    for (const button of this.element.querySelectorAll("button[data-emoji][data-search-name]"))
      this.names.set(button.dataset.emoji, button.dataset.searchName)
    this.initialRecent = this.recentButtons.map((button) => button.dataset.emoji)
    this.tone = this.readTone()
    this.syncTones()
    // The catalog is every emoji there is. It loads once someone reaches for the picker, not
    // with each page that has one: opening it waits for the same request.
    this.reach = () => this.fetchCatalog()
    for (const type of REACH)
      this.element.addEventListener(type, this.reach, { once: true, passive: true })
    this.hear = (event) => this.heard(event)
    for (const type of HEARD) this.element.addEventListener(type, this.hear)
    this.initialCustom = this.customTarget.value
    connected.add(this)
    // Started on first use (lazy: true, helpers/lazy_controllers), it has been reached for
    // already; the press that started it is held until lc-emoji-picker:connect.
    if (this.element.hasAttribute("data-lc-lazy-controller")) this.fetchCatalog()
    this.dispatch("connect", { cancelable: false })
  }

  disconnect() {
    for (const type of REACH) this.element.removeEventListener(type, this.reach)
    for (const type of HEARD) this.element.removeEventListener(type, this.hear)
    connected.delete(this)
    super.disconnect()
  }

  // The picker's parts carry no actions: each event is heard once here and handed to the part it
  // came from, which is what an action on that part did.
  heard(event) {
    const { target } = event
    const inPanel = this.panelTarget.contains(target)
    switch (event.type) {
      case "click": {
        if (this.triggerTarget.contains(target)) return this.toggle(event, this.triggerTarget)
        if (!inPanel) return
        const tab = target.closest("[data-lc-emoji-picker-target~=tab]")
        if (tab) this.jumpTo(event, tab)
        else if (target.closest("[data-slot=emoji-picker-error] button")) this.retry()
        return this.select(event)
      }
      case "change":
        if (this.radios.includes(target)) this.choose()
        return
      case "input":
        if (target === this.searchInputTarget) this.filter()
        return
      case "keydown":
        if (target === this.searchInputTarget) this.onSearchKeydown(event)
        else if (this.bodyTarget.contains(target)) this.navigateGrid(event)
        return
      case "focusin":
        if (this.bodyTarget.contains(target)) this.trackGridFocus(event)
        if (inPanel) this.preview(event)
        return
      case "pointerover":
        if (inPanel) this.preview(event)
        return
      case "lc-menu:choose":
        if (inPanel) this.selectTone(event)
    }
  }

  // A reset restores which radio is checked, not the emoji this one was given since; the trigger
  // follows once it has.
  formReset(event) {
    if (event.target !== this.customTarget.form) return
    setTimeout(() => {
      this.customTarget.value = this.initialCustom
      this.syncOptions()
    })
  }

  open(opener) {
    this.renderRecent()
    super.open(opener)
  }

  // An emoji in the panel.
  select(event) {
    const button = event.target.closest("button[data-emoji]")
    if (!button) return

    event.preventDefault()
    const value = this.tonedValue(button)
    this.names.set(value, button.dataset.searchName || value)
    this.value = value
    this.checkedRadio.dispatchEvent(new Event("change", { bubbles: true }))
  }

  // A radio changed: a quick choice was picked, or select() set one.
  async choose() {
    const value = this.value
    this.rememberRecent(value)
    this.defaultPreview = [value, this.names.get(value) ?? value]
    this.syncOptions()
    this.dispatch("change", { detail: { value } })
    await this.close()
    if (this.autoSubmitValue) this.customTarget.form?.requestSubmit()
  }

  syncOptions() {
    const value = this.value
    // Only the options that change are written: each write restyles its option.
    for (const button of this.bodyTarget.querySelectorAll("button[data-emoji]")) {
      const selected = String(this.tonedValue(button) === value)
      if (button.getAttribute("aria-selected") !== selected)
        button.setAttribute("aria-selected", selected)
    }

    const trigger = this.triggerTarget
    const picked = this.customTarget.checked && value !== ""
    trigger.textContent = picked ? value : trigger.dataset.defaultLabel
    if (trigger.hasAttribute("aria-pressed")) trigger.setAttribute("aria-pressed", String(picked))
    const name = picked ? this.names.get(value) : null
    trigger.setAttribute("aria-label", [trigger.dataset.label, name].filter(Boolean).join(": "))
  }

  resultButton(entry) {
    const emoji = entry.tone ? this.applyTone(entry.key, this.tone) : entry.key
    const button = option(entry.key, entry.label, emoji === this.value)
    if (entry.tone) button.dataset.tone = "true"
    button.textContent = emoji
    return button
  }

  activateCatalog(catalog) {
    super.activateCatalog(catalog)
    this.renderRecent()
    this.observeGrids(catalog)
  }

  closed() {
    this.gridResize?.disconnect()
    this.gridResize = null
    super.closed()
  }

  // The catalog's grids are laid out only near the screen (content-visibility in the CSS); one
  // further off stands in at --_lc-emoji-grid-size, which has to be its height to the pixel, or a
  // jump to a section would land beside it as the grids it scrolls past take their real height.
  // Every cell is the same size, so a grid's height follows from its count: a grid that is shown
  // says how many cells fit in a row and how far apart the rows are. A ResizeObserver reports the
  // heights once layout is done, so nothing here makes the browser lay out.
  observeGrids(catalog) {
    this.gridResize?.disconnect()
    this.gridHeights = new Map()
    this.gridResize = new ResizeObserver((entries) => {
      for (const { target, contentRect } of entries)
        this.gridHeights.set(target, contentRect.height)
      this.sizeGrids()
    })
    for (const grid of this.catalogGrids(catalog)) this.gridResize.observe(grid)
  }

  sizeGrids() {
    const grids = [...this.gridHeights.keys()]
    const shown = grids.find((grid) =>
      grid.firstElementChild?.checkVisibility({ contentVisibilityAuto: true }),
    )
    if (!shown) return

    const cells = shown.children
    let columns = 1
    while (columns < cells.length && cells[columns].offsetTop === cells[0].offsetTop) columns++
    const gap = Number.parseFloat(getComputedStyle(shown).rowGap) || 0
    const rows = (grid) => Math.ceil(grid.childElementCount / columns)
    const pitch = (this.gridHeights.get(shown) + gap) / rows(shown)
    for (const grid of grids) {
      const size = `${rows(grid) * pitch - gap}px`
      if (grid.style.getPropertyValue("--_lc-emoji-grid-size") !== size)
        grid.style.setProperty("--_lc-emoji-grid-size", size)
    }
  }

  catalogGrids(catalog) {
    return catalog.querySelectorAll("[data-slot=emoji-picker-grid]")
  }

  indexCatalog(catalog) {
    super.indexCatalog(catalog)
    for (const entry of this.entries) this.names.set(entry.key, entry.label)
    this.applyToneToCatalog()
  }

  indexOption(button) {
    return {
      ...super.indexOption(button),
      name: button.dataset.searchName || "",
      label: button.dataset.searchName || button.dataset.emoji,
      tone: button.dataset.tone === "true",
    }
  }

  // From the tone menu's lc-menu:choose.
  selectTone(event) {
    this.tone = Number(event.detail.value) || 0
    this.storeTone(this.tone)
    this.syncTones()
    this.applyToneToCatalog()
    for (const button of this.resultsGridTarget.querySelectorAll("button[data-tone]"))
      button.textContent = this.applyTone(button.dataset.emoji, this.tone)
    this.syncOptions()
  }

  syncTones() {
    const glyph = `✋${TONE_MODIFIERS[this.tone]}`
    if (this.hasToneGlyphTarget && this.toneGlyphTarget.textContent !== glyph)
      this.toneGlyphTarget.textContent = glyph
    this.toneTargets.forEach((tone, index) => {
      const checked = String(index === this.tone)
      if (tone.getAttribute("aria-checked") !== checked) tone.setAttribute("aria-checked", checked)
    })
  }

  // The catalog arrives untoned, so with the default tone nothing is written.
  applyToneToCatalog() {
    for (const entry of this.entries) {
      if (!entry.tone) continue
      const emoji = this.applyTone(entry.key, this.tone)
      if (entry.button.textContent !== emoji) entry.button.textContent = emoji
    }
  }

  tonedValue(button) {
    return this.tone && button.dataset.tone === "true"
      ? this.applyTone(button.dataset.emoji, this.tone)
      : button.dataset.emoji
  }

  applyTone(emoji, tone) {
    if (!tone) return emoji

    const [base, ...rest] = Array.from(emoji)
    return base + TONE_MODIFIERS[tone] + rest.filter((point) => point !== "️").join("")
  }

  readTone() {
    try {
      return Number(window.localStorage.getItem(TONE_STORAGE_KEY)) || 0
    } catch {
      return 0
    }
  }

  storeTone(tone) {
    try {
      window.localStorage.setItem(TONE_STORAGE_KEY, String(tone))
    } catch {}
  }

  previewFor(button) {
    const emoji = button.textContent.trim()
    return [emoji, button.dataset.searchName || emoji]
  }

  rememberRecent(emoji) {
    if (!this.recentStorageKey || !emoji) return

    const recent = [emoji, ...this.recentEmojis.filter((value) => value !== emoji)]
    try {
      const kept = JSON.stringify(recent.slice(0, this.recentLimitValue))
      window.localStorage.setItem(this.recentStorageKey, kept)
    } catch {}
  }

  // The recent section and its tab show once there is something in them. A recent emoji is named
  // by the catalog once that has loaded, and by the server's markup until then.
  renderRecent() {
    const emojis = this.recentEmojis
    const section = this.recentTarget
    const value = this.value
    section.hidden = emojis.length === 0
    for (const tab of this.tabTargets)
      if (tab.dataset.targetSection === "recent") tab.hidden = section.hidden
    section
      .querySelector("[data-slot=emoji-picker-grid]")
      .replaceChildren(
        ...emojis.map((emoji) => option(emoji, this.names.get(emoji) ?? emoji, emoji === value)),
      )
    section.querySelector("[data-slot=emoji-picker-count]").textContent = emojis.length
  }

  get value() {
    return this.checkedRadio?.value ?? ""
  }

  // Sets the value without announcing a change: a quick choice when it is one, else the picked emoji.
  set value(value) {
    const radio = this.quickRadios.find((quick) => quick.value === value) ?? this.customTarget
    radio.value = value
    radio.checked = true
    this.syncOptions()
  }

  get checkedRadio() {
    return this.radios.find((radio) => radio.checked)
  }

  get radios() {
    return [...this.quickRadios, this.customTarget]
  }

  get quickRadios() {
    return [...this.element.querySelectorAll("[data-slot=emoji-picker-choice] > input")]
  }

  get recentButtons() {
    return [...this.recentTarget.querySelectorAll("button[data-emoji]")]
  }

  get catalogAnchor() {
    return this.recentTarget
  }

  get recentEmojis() {
    return [...new Set([...this.storedRecent, ...this.initialRecent])].slice(
      0,
      this.recentLimitValue,
    )
  }

  get storedRecent() {
    if (!this.recentStorageKey) return []

    try {
      const parsed = JSON.parse(window.localStorage.getItem(this.recentStorageKey) || "[]")
      return Array.isArray(parsed) ? parsed.filter((value) => typeof value === "string") : []
    } catch {
      return []
    }
  }

  get recentStorageKey() {
    return this.recentScopeValue ? `lostcoords_ui:emoji-picker:${this.recentScopeValue}` : null
  }
}
