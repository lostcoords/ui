import { LcController } from "../helpers/controller.js"
import { registerDialog } from "../helpers/dialog.js"
import { topModalElement } from "../helpers/dismiss_stack.js"
import { currentOpener, settleFocus } from "../helpers/focus.js"
import { fieldKeydown, matches, optionKeydown, showMatches } from "../helpers/listbox.js"
import {
  forgetQueries,
  recentQueries,
  recentResults,
  rememberQuery,
  rememberResult,
} from "../helpers/recent_queries.js"
import { announceRequestFailure, fetchHtml } from "../helpers/request_failure.js"
import { isShortcut, parseShortcut } from "../helpers/shortcut.js"
import { motionToken, prefersReducedMotion } from "../helpers/viewport.js"

export default class extends LcController {
  static attrs = {
    src: String,
    param: { type: String, default: "q" },
    empty: String,
    errorText: String,
    one: String,
    other: String,
    shortcut: String,
    history: String,
    historyLimit: { type: Number, default: 5 },
    historyItems: { type: String, default: "queries" },
    anchored: Boolean,
  }
  static on = {
    click: {
      "search-trigger": "open",
      "search-bar": "focusInput",
      "search-clear": "clear",
      "search-cancel": "close",
      "search-history-clear": "forget",
      "search-recent": "recall",
      "search-dialog": "dismiss",
    },
    input: { "search-input": "input" },
    compositionend: { "search-input": "input" },
    submit: { "search-form": "submit" },
    close: { "search-dialog": "closed" },
    keydown: { "search-dialog": "navigate" },
    focusin: { "search-dialog": "track" },
  }

  get #trigger() {
    return this.part("search-trigger")
  }
  get #dialog() {
    return this.part("search-dialog")
  }
  get #stack() {
    return this.part("search-stack")
  }
  get #bar() {
    return this.part("search-bar")
  }
  get #glyph() {
    return this.part("search-glyph")
  }
  get #field() {
    return this.part("search-input")
  }
  get #clearButton() {
    return this.part("search-clear")
  }
  get #cancelButton() {
    return this.part("search-cancel")
  }
  get #panel() {
    return this.part("search-panel")
  }
  get #results() {
    return this.part("search-results")
  }
  get #emptyNote() {
    return this.part("search-empty")
  }
  get #status() {
    return this.part("search-status")
  }
  get #hint() {
    return this.part("search-shortcut")
  }
  get #historyBox() {
    return this.part("search-history")
  }
  get #historyList() {
    return this.part("search-history-list")
  }
  get #historyRow() {
    return this.part("search-history-row")
  }

  setup() {
    this.animations = []
    this.placed = () => this.place()
    this.observer = new MutationObserver(() => {
      this.refresh()
      this.keepFocus()
    })
    this.observer.observe(this.#results, { childList: true, subtree: true })
    this.bindShortcut()
    this.dispatch("connect", { cancelable: false })
  }

  teardown() {
    this.observer.disconnect()
    clearTimeout(this.timeout)
    this.request?.abort()
    this.returnFocus = null
    this.reset()
  }

  pageLeaving() {
    this.reset()
  }

  bindShortcut() {
    if (!this.shortcut) return
    const shortcut = parseShortcut(this.shortcut)
    this.#trigger.setAttribute("aria-keyshortcuts", shortcut.aria)
    if (this.#hint) this.#hint.textContent = shortcut.hint
    this.shortcutPressed = (event) => {
      if (event.defaultPrevented || event.isComposing || event.repeat) return
      if (!isShortcut(event, shortcut)) return
      const modal = topModalElement()
      if (modal && modal !== this.#dialog) return
      if (this.#trigger.closest("[inert]")) return
      event.preventDefault()
      this.open()
    }
    this.listen(document, "keydown", this.shortcutPressed)
  }

  open(event, part) {
    if (this.closing) this.reset()
    if (this.#dialog.open) return this.#field.focus()
    const pressed = event?.isTrusted && part === this.#trigger
    this.returnFocus = (pressed ? null : currentOpener(this.#dialog)) ?? this.#trigger
    if (this.anchored) {
      this.place()
      addEventListener("resize", this.placed, { passive: true })
    }
    this.element.dataset.open = ""
    this.#dialog.showModal()
    this.unregisterDialog = registerDialog(this.#dialog, { close: () => this.close() })
    this.#field.focus({ preventScroll: true })
    this.#field.select()
    if (this.searched !== this.query) this.search()
    this.showHistory()
    this.refresh()
    this.grow()
  }

  close() {
    if (!this.#dialog.open || this.closing) return
    this.closing = true
    this.#dialog.setAttribute("data-closing", "")
    if (this.#dialog.contains(document.activeElement)) document.activeElement.blur()
    this.fade()
    const exit = this.animations
    Promise.allSettled(exit.map((animation) => animation.finished)).then(() => {
      if (this.animations === exit) this.reset()
    })
  }

  reset() {
    this.animations.forEach((animation) => animation.cancel())
    this.animations = []
    if (this.#dialog) {
      this.#dialog.removeAttribute("data-closing")
      this.#dialog.close()
    }
    this.unregisterDialog?.()
    this.unregisterDialog = null
    this.closing = false
    removeEventListener("resize", this.placed)
    delete this.element.dataset.open
  }

  place() {
    const anchor = this.#trigger.closest("[data-lc-search-anchor]") ?? this.#trigger
    const box = anchor.getBoundingClientRect()
    const rtl = getComputedStyle(anchor).direction === "rtl"
    const style = this.#dialog.style
    style.setProperty("--_lc-search-top", `${box.top}px`)
    style.setProperty("--_lc-search-start", rtl ? `calc(100% - ${box.right}px)` : `${box.left}px`)
    style.setProperty("--_lc-search-width", `${box.width}px`)
    style.setProperty("--_lc-search-height", `${box.height}px`)
  }

  closed() {
    if (this.#dialog.open) return
    this.reset()
    this.returnFocus?.focus({ preventScroll: true })
    this.returnFocus = null
    settleFocus()
  }

  dismiss(event) {
    const { target } = event
    if (target === this.#dialog || target.hasAttribute("data-lc-search-dismiss")) this.close()
    else {
      const chosen = target.closest("[data-slot=search-result], a[data-slot=search-recent]")
      if (!chosen) return
      this.remember(chosen)
      this.close()
    }
  }

  remember(row) {
    if (!this.history) return
    if (this.historyItems !== "results")
      return rememberQuery(this.history, this.query, this.historyLimit)
    const text = (slot) => row.querySelector(`[data-slot=${slot}]`)?.textContent ?? ""
    rememberResult(
      this.history,
      {
        url: row.getAttribute("href") ?? "",
        title: text("search-result-title") || row.textContent,
        detail: text("search-result-detail"),
      },
      this.historyLimit,
    )
  }

  track(event) {
    this.inResults = this.#results.contains(event.target)
  }

  keepFocus() {
    if (!this.inResults || !this.#dialog.open) return
    if (this.#results.contains(document.activeElement)) return
    const first = this.visibleResults()[0] ?? this.#field
    first.focus({ preventScroll: true })
  }

  focusInput(event) {
    if (!event.target.closest("button")) this.#field.focus()
  }

  clear() {
    this.#field.value = ""
    this.#field.focus()
    this.input()
  }

  input(event) {
    if (event?.isComposing) return
    this.#clearButton.hidden = !this.#field.value
    this.showHistory()
    clearTimeout(this.timeout)
    if (this.src) this.timeout = setTimeout(() => this.search(), 150)
    else this.search()
  }

  submit(event) {
    event.preventDefault()
    this.openFirst()
  }

  navigate(event) {
    const options = [...this.visibleRecent(), ...this.visibleResults()]
    if (event.target === this.#field) fieldKeydown(event, options, { enter: false })
    else if (options.includes(event.target)) optionKeydown(event, options, this.#field)
  }

  recall(event, row) {
    if (row.matches("a")) return this.dismiss(event)

    const query = row.querySelector("[data-slot=search-result-title]").textContent
    this.#field.value = query
    this.#field.focus()
    this.#field.setSelectionRange(query.length, query.length)
    this.input()
  }

  forget() {
    forgetQueries(this.history)
    this.#field.focus()
    this.showHistory()
  }

  showHistory() {
    if (!this.history || !this.#historyBox) return
    const results = this.historyItems === "results"
    const recent = this.#field.value.trim()
      ? []
      : results
        ? recentResults(this.history)
        : recentQueries(this.history).map((query) => ({ title: query }))
    const entries = recent.slice(0, this.historyLimit)
    const key = ({ url, title, detail }) => [url, title, detail].join("\t")
    const text = (row, slot) => row.querySelector(`[data-slot=${slot}]`)?.textContent
    const shown = this.parts("search-recent").map((row) =>
      key({
        url: results ? row.getAttribute("href") : null,
        title: text(row, "search-result-title"),
        detail: results ? text(row, "search-result-detail") : null,
      }),
    )
    if (entries.map(key).join("\n") !== shown.join("\n")) {
      this.#historyList.replaceChildren(
        ...entries.map(({ url, title, detail }) => {
          const row = this.#historyRow.content.firstElementChild.cloneNode(true)
          row.querySelector("[data-slot=search-result-title]").textContent = title
          if (results) {
            row.setAttribute("href", url)
            row.querySelector("[data-slot=search-result-detail]").textContent = detail
          }
          return row
        }),
      )
    }
    if (this.#historyBox.hidden === entries.length > 0) {
      this.#historyBox.hidden = entries.length === 0
      this.refresh()
    }
  }

  visibleRecent() {
    if (!this.#historyBox || this.#historyBox.hidden) return []
    return this.parts("search-recent")
  }

  get query() {
    return this.#field.value.normalize("NFKC").trim()
  }

  search() {
    const query = this.query
    this.searched = query
    const event = this.dispatch("query", {
      detail: { query, results: this.#results },
      cancelable: true,
    })
    if (event.defaultPrevented) return
    if (this.src) this.load(query)
    else this.filter(query)
  }

  load(query) {
    this.request?.abort()
    const request = new AbortController()
    this.request = request
    const url = new URL(this.src, location.href)
    url.searchParams.set(this.param, query)
    this.failed = false
    this.busy(true)
    this.loading = fetchHtml(url, { signal: request.signal })
      .then((html) => {
        if (this.request !== request) return
        this.loaded = query
        this.busy(false)
        this.#results.innerHTML = html
      })
      .catch((error) => {
        if (error.name === "AbortError" || this.request !== request) return
        announceRequestFailure(this.element, {
          kind: error.status ? "server" : "network",
          status: error.status ?? null,
          url: url.href,
          attempts: error.attempts,
        })
        this.failed = true
        this.loaded = query
        this.#results.replaceChildren()
        this.busy(false)
      })
    return this.loading
  }

  busy(pending) {
    this.pending = pending
    if (pending) this.#panel.setAttribute("aria-busy", "true")
    else this.#panel.removeAttribute("aria-busy")
    this.refresh()
  }

  filter(query) {
    for (const result of this.parts("search-result")) {
      result.hidden = !matches(
        `${result.dataset.lcSearchKeywords ?? ""} ${result.textContent}`,
        query,
      )
    }
    this.refresh()
  }

  openFirst() {
    clearTimeout(this.timeout)
    if (this.src && this.loaded !== this.query) {
      const query = this.query
      if (this.searched !== query) this.search()
      this.loading?.then(() => this.loaded === query && this.openFirst())
      return
    }
    this.visibleResults()[0]?.click()
  }

  visibleResults() {
    return this.parts("search-result").filter((result) => result.checkVisibility())
  }

  refresh() {
    for (const group of this.#results.querySelectorAll("[data-slot=search-group]")) {
      group.hidden = ![...group.querySelectorAll("[data-slot=search-result]")].some(
        (result) => !result.hidden,
      )
    }
    const count = this.parts("search-result").filter(
      (result) => !this.#results.contains(result.closest("[hidden]")),
    ).length
    const none = showMatches(
      { status: this.#status, empty: this.#emptyNote },
      {
        count,
        searching: !this.pending && (this.failed || Boolean(this.query)),
        one: this.one,
        other: this.other,
        note: this.failed ? this.errorText : this.empty.replace("%{query}", this.query),
      },
    )
    const recent = this.#historyBox && !this.#historyBox.hidden
    this.#panel.hidden = count === 0 && !none && !recent
  }

  grow() {
    this.animations.forEach((animation) => animation.cancel())
    this.animations = []
    if (prefersReducedMotion()) return
    const timing = {
      duration: motionToken("--lc-duration-sheet"),
      easing: motionToken("--lc-ease-out-expo"),
      fill: "both",
    }
    const fade = [
      { opacity: 0, translate: "0 -0.5rem" },
      { opacity: 1, translate: "0 0" },
    ]
    if (this.anchored) {
      this.animations = [this.#panel.animate(fade, { ...timing, delay: 60 })]
      return
    }
    const from = this.#trigger.getBoundingClientRect()
    const to = this.#bar.getBoundingClientRect()
    const glyph = this.#glyph.getBoundingClientRect()
    const icon = this.#trigger.querySelector("svg").getBoundingClientRect()
    const insetY = Math.max((to.height - from.height) / 2, 0)
    const shiftY = from.top + from.height / 2 - (to.top + to.height / 2)
    this.animations = [
      this.#bar.animate(
        [
          {
            clipPath: `inset(${insetY}px ${Math.max(to.right - from.right, 0)}px ${insetY}px ${Math.max(from.left - to.left, 0)}px round 999px)`,
            translate: `0 ${shiftY}px`,
          },
          { clipPath: "inset(-1.5rem round 999px)", translate: "0 0" },
        ],
        timing,
      ),
      this.#glyph.animate(
        [
          { translate: `${icon.left + (icon.width - glyph.width) / 2 - glyph.left}px 0` },
          { translate: "0 0" },
        ],
        timing,
      ),
      this.#field.animate([{ opacity: 0 }, { opacity: 1 }], { ...timing, delay: 120 }),
      this.#panel.animate(fade, { ...timing, delay: 60 }),
      this.#cancelButton.animate(fade, timing),
      this.#dialog.animate([{ opacity: 0 }, { opacity: 1 }], {
        ...timing,
        pseudoElement: "::backdrop",
      }),
    ]
  }

  fade() {
    this.animations.forEach((animation) => animation.cancel())
    this.animations = []
    if (prefersReducedMotion()) return
    const timing = {
      duration: motionToken("--lc-duration-exit-sm"),
      easing: motionToken("--lc-ease-standard"),
      fill: "both",
    }
    this.animations = [
      this.#stack.animate([{ opacity: 1 }, { opacity: 0 }], timing),
      this.#dialog.animate([{ opacity: 1 }, { opacity: 0 }], {
        ...timing,
        pseudoElement: "::backdrop",
      }),
    ]
  }
}
