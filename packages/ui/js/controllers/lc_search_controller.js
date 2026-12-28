import { composing } from "lostcoords/ui/helpers/composing"
import { LcController } from "lostcoords/ui/helpers/controller"
import { registerDialog } from "lostcoords/ui/helpers/dialog"
import { topModalElement } from "lostcoords/ui/helpers/dismiss_stack"
import { currentOpener, focusOnReturn } from "lostcoords/ui/helpers/focus"
import { keyboardInset, watchKeyboard } from "lostcoords/ui/helpers/keyboard"
import { fieldKeydown, filterRows, optionKeydown, showMatches } from "lostcoords/ui/helpers/listbox"
import {
  forgetQueries,
  forgetRecent,
  recentQueries,
  recentResults,
  rememberQuery,
  rememberResult,
} from "lostcoords/ui/helpers/recent_queries"
import { announceRequestFailure, fetchHtml } from "lostcoords/ui/helpers/request_failure"
import { isShortcut, parseShortcut } from "lostcoords/ui/helpers/shortcut"
import { motionToken, prefersReducedMotion } from "lostcoords/ui/helpers/viewport"

// Full-screen search. Each query dispatches lc-search:query with { query, results }; a listener
// that calls preventDefault fills results itself. Otherwise the controller asks the server
// (src) for the results HTML, or filters the rows already rendered by their text.
//
// With history (the localStorage key), the query of each result a person opens is remembered, and
// while the field is empty the recent queries lead the list: the arrows reach them as they reach
// the results, a press puts one back in the field, and Clear forgets them all. With historyItems
// "results" it is the result itself, its link, title and detail, and a press opens it again.
//
// Anchored, it opens as a dropdown from its trigger's box, or the box around it marked
// data-lc-search-anchor: the stylesheet places the stack from the box, which open() measures
// before it shows anything and a resize measures again.
//
// lc_search starts it on first use (data-lc-lazy-controller): the page fetches this once someone
// presses, focuses or types the shortcut. It dispatches lc-search:connect as it connects.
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
      "search-history-remove": "removeRecent",
      "search-recent": "recall",
      "search-dialog": "dismiss",
    },
    compositionstart: { "search-input": "interrupt" },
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
  get #field() {
    return this.part("search-input")
  }
  get #panel() {
    return this.part("search-panel")
  }
  get #results() {
    return this.part("search-results")
  }
  get #historyBox() {
    return this.part("search-history")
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
    // A search that starts on first use (helpers/lazy_controllers) holds the press until this.
    this.dispatch("connect", { cancelable: false })
  }

  teardown() {
    this.observer.disconnect()
    clearTimeout(this.timeout)
    this.request?.abort()
    this.returnFocus = null
    this.reset()
  }

  // Before the page is cached, so a restored page never shows search open.
  pageLeaving() {
    this.reset()
  }

  // The page-wide key that opens search, or refocuses its field while it is open. The trigger
  // announces it through aria-keyshortcuts and shows it in the reader's own notation.
  bindShortcut() {
    if (!this.shortcut) return
    const shortcut = parseShortcut(this.shortcut)
    this.#trigger.setAttribute("aria-keyshortcuts", shortcut.aria)
    const hint = this.part("search-shortcut")
    if (hint) hint.textContent = shortcut.hint
    this.shortcutPressed = (event) => {
      if (event.defaultPrevented || composing(event) || event.repeat) return
      if (!isShortcut(event, shortcut)) return
      const modal = topModalElement()
      if (modal && modal !== this.#dialog) return
      if (this.#trigger.closest("[inert]")) return
      event.preventDefault()
      this.open()
    }
    this.listen(document, "keydown", this.shortcutPressed)
  }

  // A press on the trigger opens from the trigger: when this started on that press
  // (helpers/lazy_controllers), helpers/focus arrived after it and never saw it.
  open(event, part) {
    // Opened during its fade: the exit is called off and the search starts over, as a dialog's does.
    if (this.closing) this.reset()
    if (this.#dialog.open) return this.#field.focus()
    // A press of a person's: data-lc-search-open presses the trigger from a script, and what it
    // returns focus to is the element that was pressed.
    const pressed = event?.isTrusted && part === this.#trigger
    this.returnFocus = (pressed ? null : currentOpener(this.#dialog)) ?? this.#trigger
    if (this.anchored) {
      this.place()
      addEventListener("resize", this.placed, { passive: true })
      this.stopWatchingKeyboard = watchKeyboard(this.placed)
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
    this.pendingOpen = null
    this.closing = true
    // Leaving, as a dialog playing its exit is (helpers/dismiss_stack): the page's shortcuts work
    // while it fades, and a key typed then isn't typed into the query.
    this.#dialog.setAttribute("data-closing", "")
    if (this.#dialog.contains(document.activeElement)) document.activeElement.blur()
    this.fade()
    const exit = this.animations
    // A search opened again meanwhile has replaced the animations: this exit was called off.
    Promise.allSettled(exit.map((animation) => animation.finished)).then(() => {
      if (this.animations === exit) this.reset()
    })
  }

  reset() {
    this.pendingOpen = null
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
    this.stopWatchingKeyboard?.()
    this.stopWatchingKeyboard = null
    delete this.element.dataset.open
  }

  // Where the anchored stack goes: the box's top, inline start, width and height, the start
  // counted from the right in right-to-left text.
  place() {
    const anchor = this.#trigger.closest("[data-lc-search-anchor]") ?? this.#trigger
    const box = anchor.getBoundingClientRect()
    const rtl = getComputedStyle(anchor).direction === "rtl"
    const style = this.#dialog.style
    style.setProperty("--_lc-search-top", `${box.top}px`)
    style.setProperty("--_lc-search-start", rtl ? `calc(100% - ${box.right}px)` : `${box.left}px`)
    style.setProperty("--_lc-search-width", `${box.width}px`)
    style.setProperty("--_lc-search-height", `${box.height}px`)
    // What an on-screen keyboard leaves: the stack's height is bounded by it, not by the window's.
    const { keyboard, height } = keyboardInset()
    const viewport = window.visualViewport
    if (keyboard > 0) style.setProperty("--_lc-search-room", `${viewport.offsetTop + height}px`)
    else style.removeProperty("--_lc-search-room")
  }

  closed() {
    // A close event from an exit that open() called off, arriving after the new open.
    if (this.#dialog.open) return
    this.reset()
    focusOnReturn(this.returnFocus)
    this.returnFocus = null
  }

  // A click anywhere on the backdrop closes search: on the dialog itself or on the bare column
  // the stack fills. So does choosing a result, which matters for links within the page and Turbo
  // visits that keep it.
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

  // The query searched with, or the result opened, by historyItems.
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

  // Where focus is in the dialog, so a swap of the results knows whether it took it.
  track(event) {
    this.inResults = this.#results.contains(event.target)
  }

  // New results replaced the row a reader had arrowed to: focus goes to the first new row, or back
  // to the field when the answer has none, instead of falling to the page.
  keepFocus() {
    if (!this.inResults || !this.#dialog.open || this.closing) return
    if (this.#results.contains(document.activeElement)) return
    const first = this.visibleResults()[0] ?? this.#field
    first.focus({ preventScroll: true })
  }

  // The bar around the field is the field's to click.
  focusInput(event) {
    if (!event.target.closest("button")) this.#field.focus()
  }

  clear() {
    this.#field.value = ""
    this.#field.focus()
    this.input()
  }

  // The previous timer would read the live field, including a candidate
  // the person hasn't accepted. Retire the old results and intent too.
  interrupt() {
    this.pendingOpen = null
    if (!this.src) return
    clearTimeout(this.timeout)
    this.inResults = false
    this.request?.abort()
    this.request = null
    this.searched = null
    this.loaded = null
    this.#results.replaceChildren()
  }

  input(event) {
    if (event?.isComposing) return
    this.interrupt()
    this.part("search-clear").hidden = !this.#field.value
    this.showHistory()
    if (!this.src) return this.search()
    this.busy(true)
    this.timeout = setTimeout(() => this.search(), 150)
  }

  submit(event) {
    event.preventDefault()
    this.openFirst()
  }

  // The field, the recent queries and the results are one list (helpers/listbox). Enter is the
  // form's: openFirst().
  navigate(event) {
    const field = this.#field
    if (event.target === field && event.key !== "ArrowDown") return
    const options = [...this.visibleRecent(), ...this.visibleResults()]
    if (event.target === field) {
      // With no rows yet the field keeps focus. The same handoff as a replaced row
      // takes ArrowDown to the first result when the answer arrives.
      if (this.pending && !options.length) {
        event.preventDefault()
        this.inResults = true
      } else fieldKeydown(event, options, { enter: false })
    } else if (options.includes(event.target)) optionKeydown(event, options, field)
  }

  // A recent query goes back in the field and is searched again. A recent result is a link.
  recall(event, row) {
    // A recent result is a link: choosing it is dismiss()'s.
    if (row.matches("a")) return this.dismiss(event)

    const query = row.querySelector("[data-slot=search-result-title]").textContent
    this.#field.value = query
    this.#field.focus()
    this.#field.setSelectionRange(query.length, query.length)
    this.input()
  }

  removeRecent(_event, button) {
    const results = this.historyItems === "results"
    const identity = (row) =>
      results
        ? row.getAttribute("href")
        : row.querySelector("[data-slot=search-result-title]").textContent
    const rows = this.visibleRecent()
    const index = this.parts("search-history-remove").indexOf(button)
    if (!rows[index]) return
    const next = rows[index + 1] ?? rows[index - 1]
    const value = identity(rows[index])
    forgetRecent(this.history, value, results)
    this.showHistory()
    if (button.isConnected) return
    const current = this.visibleRecent()
    const target = next && current.find((row) => identity(row) === identity(next))
    const row = target ?? current.at(-1)
    const remove = row?.parentElement.querySelector("[data-slot=search-history-remove]")
    ;(remove ?? this.#field).focus()
  }

  forget() {
    forgetQueries(this.history)
    this.#field.focus()
    this.showHistory()
  }

  // The recent queries or results show while the field is empty, and only then.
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
      this.part("search-history-list").replaceChildren(
        ...entries.map(({ url, title, detail }) => {
          const item = this.part("search-history-row").content.firstElementChild.cloneNode(true)
          const row = item.querySelector("[data-slot=search-recent]")
          const remove = item.querySelector("[data-slot=search-history-remove]")
          remove.ariaLabel = remove.ariaLabel.replace("%{label}", () => title)
          row.querySelector("[data-slot=search-result-title]").textContent = title
          if (results) {
            row.setAttribute("href", url)
            row.querySelector("[data-slot=search-result-detail]").textContent = detail
          }
          return item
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
    clearTimeout(this.timeout)
    const query = this.query
    this.searched = query
    const event = this.dispatch("query", {
      detail: { query, results: this.#results },
      cancelable: true,
    })
    if (event.defaultPrevented) {
      if (this.pending) this.busy(false)
      return
    }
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
    fetchHtml(url, { signal: request.signal })
      .then((html) => {
        if (this.request !== request) return
        this.loaded = query
        this.#results.innerHTML = html
        this.busy(false)
        if (this.pendingOpen === query) {
          this.pendingOpen = null
          this.visibleResults()[0]?.click()
        }
      })
      // A failed search shows no stale results under the new query: the panel says so, and the app
      // hears it through lc-request:failed.
      .catch((error) => {
        if (error.name === "AbortError" || this.request !== request) return
        announceRequestFailure(this.element, {
          kind: error.status ? "server" : "network",
          status: error.status ?? null,
          url: url.href,
          attempts: error.attempts,
        })
        this.pendingOpen = null
        this.failed = true
        this.loaded = query
        this.#results.replaceChildren()
        this.busy(false)
      })
  }

  // While the server answers, the empty and prompt notes wait, so they never flash before results.
  busy(pending) {
    this.pending = pending
    if (pending) this.#panel.setAttribute("aria-busy", "true")
    else this.#panel.removeAttribute("aria-busy")
    this.refresh()
  }

  filter(query) {
    const rows = this.parts("search-result")
    filterRows(rows, query, (row) => `${row.dataset.lcSearchKeywords ?? ""} ${row.textContent}`)
    this.refresh(rows)
  }

  // Enter in the field opens the top result; while the server is still answering a newer
  // query, it waits for that answer.
  openFirst() {
    if (this.src && this.loaded !== this.query) {
      const query = this.query
      this.pendingOpen = query
      if (this.searched !== query) this.search()
      return
    }
    this.visibleResults()[0]?.click()
  }

  visibleResults() {
    return this.parts("search-result").filter((result) => result.checkVisibility())
  }

  // Groups without a visible result hide, the note shows for a query with no results or a search
  // that failed, and the status announces the count or the note.
  refresh(rows = this.parts("search-result")) {
    const results = this.#results
    for (const group of results.querySelectorAll("[data-slot=search-group]")) {
      group.hidden = ![...group.querySelectorAll("[data-slot=search-result]")].some(
        (result) => !result.hidden,
      )
    }
    // A result counts unless it, or something between it and the results, is hidden. The panel
    // is outside them: it hides while there is nothing to show, and results that arrive later
    // must still count to show it again.
    const count = rows.filter((row) => !results.contains(row.closest("[hidden]"))).length
    const none = showMatches(
      { status: this.part("search-status"), empty: this.part("search-empty") },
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

  // The bar grows out of the trigger and the glyph slides from the trigger's icon to its
  // place in the field; the rest fades in behind it.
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
    // Anchored, the field is already where the box was: only the results drop in under it, and
    // nothing is measured once the dialog shows.
    if (this.anchored) {
      this.animations = [this.#panel.animate(fade, { ...timing, delay: 60 })]
      return
    }
    const from = this.#trigger.getBoundingClientRect()
    const bar = this.part("search-bar")
    const iconSlot = this.part("search-glyph")
    const to = bar.getBoundingClientRect()
    const glyph = iconSlot.getBoundingClientRect()
    const icon = this.#trigger.querySelector("svg").getBoundingClientRect()
    const insetY = Math.max((to.height - from.height) / 2, 0)
    const shiftY = from.top + from.height / 2 - (to.top + to.height / 2)
    this.animations = [
      bar.animate(
        [
          {
            clipPath: `inset(${insetY}px ${Math.max(to.right - from.right, 0)}px ${insetY}px ${Math.max(from.left - to.left, 0)}px round 999px)`,
            translate: `0 ${shiftY}px`,
          },
          { clipPath: "inset(-1.5rem round 999px)", translate: "0 0" },
        ],
        timing,
      ),
      iconSlot.animate(
        [
          { translate: `${icon.left + (icon.width - glyph.width) / 2 - glyph.left}px 0` },
          { translate: "0 0" },
        ],
        timing,
      ),
      this.#field.animate([{ opacity: 0 }, { opacity: 1 }], { ...timing, delay: 120 }),
      this.#panel.animate(fade, { ...timing, delay: 60 }),
      this.part("search-cancel").animate(fade, timing),
      this.#dialog.animate([{ opacity: 0 }, { opacity: 1 }], {
        ...timing,
        pseudoElement: "::backdrop",
      }),
    ]
  }

  // Closing doesn't play the opening back into the trigger: the overlay just fades.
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
      this.part("search-stack").animate([{ opacity: 1 }, { opacity: 0 }], timing),
      this.#dialog.animate([{ opacity: 1 }, { opacity: 0 }], {
        ...timing,
        pseudoElement: "::backdrop",
      }),
    ]
  }
}
