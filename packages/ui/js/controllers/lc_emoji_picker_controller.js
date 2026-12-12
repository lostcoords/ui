import { CatalogPicker } from "lostcoords/ui/helpers/catalog_picker"

const TONE_MODIFIERS = ["", "\u{1F3FB}", "\u{1F3FC}", "\u{1F3FD}", "\u{1F3FE}", "\u{1F3FF}"]
const TONE_STORAGE_KEY = "lostcoords_ui:lc-emoji-picker:tone"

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
  static attrs = {
    autoSubmit: Boolean,
    recentLimit: { type: Number, default: 12 },
    recentScope: String,
  }
  // On top of the picker's own (helpers/catalog_picker): an emoji in the panel, a radio, a tone.
  static on = {
    click: { "picker-panel": "select" },
    change: { "emoji-picker-choice": "choose", "emoji-picker-custom": "choose" },
    "lc-menu:choose": { "picker-panel": "selectTone" },
  }

  static optionKey = "emoji"
  static previewSlots = ["emoji-picker-preview-emoji", "emoji-picker-preview-name"]

  // A field, not set in connect: an outlet's owner may set the value before this connects.
  names = new Map()

  // The field that carries a picked emoji, for an outlet that disables or reads it.
  get custom() {
    return this.part("emoji-picker-custom")
  }

  get recent() {
    return this.body.querySelector('[data-slot="emoji-picker-section"][data-section="recent"]')
  }

  // The section the search fills: the one without a catalog key.
  get results() {
    return this.body.querySelector('[data-slot="emoji-picker-section"]:not([data-section])')
  }

  get resultsGrid() {
    return this.results.querySelector('[data-slot="emoji-picker-grid"]')
  }

  get resultsCount() {
    return this.results.querySelector('[data-slot="emoji-picker-count"]')
  }

  get toneGlyph() {
    return this.part("emoji-picker-tone-glyph")
  }

  get toneItems() {
    return [...this.panel.querySelectorAll('[role="menuitemradio"]')]
  }

  setup() {
    super.setup()
    for (const button of this.element.querySelectorAll("button[data-emoji][data-search-name]"))
      this.names.set(button.dataset.emoji, button.dataset.searchName)
    this.initialRecent = this.recentButtons.map((button) => button.dataset.emoji)
    this.tone = this.readTone()
    this.syncTones()
    this.initialCustom = this.custom.value
    this.listen(document, "reset", (event) => this.formReset(event))
    // The picker starts on first use (helpers/lazy_controllers), so someone has reached for it:
    // the catalog of every emoji loads now, and the press that started it is held until
    // lc-emoji-picker:connect. Opening the panel waits for the same request.
    this.fetchCatalog()
    this.dispatch("connect", { cancelable: false })
  }

  // A reset restores which radio is checked, not the emoji this one was given since; the trigger
  // follows once it has.
  formReset(event) {
    if (event.target !== this.custom.form) return
    setTimeout(() => {
      this.custom.value = this.initialCustom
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
    this.dispatch("change", { cancelable: false, detail: { value } })
    await this.close()
    if (this.autoSubmit) this.custom.form?.requestSubmit()
  }

  syncOptions() {
    const value = this.value
    // Only the options that change are written: each write restyles its option.
    for (const button of this.body.querySelectorAll("button[data-emoji]")) {
      const selected = String(this.tonedValue(button) === value)
      if (button.getAttribute("aria-selected") !== selected)
        button.setAttribute("aria-selected", selected)
    }

    const trigger = this.trigger
    const picked = this.custom.checked && value !== ""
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
    return super.closed()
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
    for (const button of this.resultsGrid.querySelectorAll("button[data-tone]"))
      button.textContent = this.applyTone(button.dataset.emoji, this.tone)
    this.syncOptions()
  }

  syncTones() {
    const glyph = `✋${TONE_MODIFIERS[this.tone]}`
    if (this.toneGlyph && this.toneGlyph.textContent !== glyph) this.toneGlyph.textContent = glyph
    this.toneItems.forEach((tone, index) => {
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
      const kept = JSON.stringify(recent.slice(0, this.recentLimit))
      window.localStorage.setItem(this.recentStorageKey, kept)
    } catch {}
  }

  // The recent section and its tab show once there is something in them. A recent emoji is named
  // by the catalog once that has loaded, and by the server's markup until then.
  renderRecent() {
    const emojis = this.recentEmojis
    const section = this.recent
    const value = this.value
    section.hidden = emojis.length === 0
    for (const tab of this.tabs)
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
    const radio = this.quickRadios.find((quick) => quick.value === value) ?? this.custom
    radio.value = value
    radio.checked = true
    this.syncOptions()
  }

  get checkedRadio() {
    return this.radios.find((radio) => radio.checked)
  }

  get radios() {
    return [...this.quickRadios, this.custom]
  }

  get quickRadios() {
    return [...this.element.querySelectorAll("[data-slot=emoji-picker-choice] > input")]
  }

  get recentButtons() {
    return [...this.recent.querySelectorAll("button[data-emoji]")]
  }

  get catalogAnchor() {
    return this.recent
  }

  get recentEmojis() {
    return [...new Set([...this.storedRecent, ...this.initialRecent])].slice(0, this.recentLimit)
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
    return this.recentScope ? `lostcoords_ui:emoji-picker:${this.recentScope}` : null
  }
}
