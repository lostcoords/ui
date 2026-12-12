import { Controller } from "@hotwired/stimulus"
import { registerDialog } from "lostcoords/ui/helpers/dialog"
import { topModalElement } from "lostcoords/ui/helpers/dismiss_stack"
import { currentOpener, settleFocus } from "lostcoords/ui/helpers/focus"
import { fieldKeydown, matches, optionKeydown, showMatches } from "lostcoords/ui/helpers/listbox"
import {
  forgetQueries,
  recentQueries,
  recentResults,
  rememberQuery,
  rememberResult,
} from "lostcoords/ui/helpers/recent_queries"
import { announceRequestFailure } from "lostcoords/ui/helpers/request_failure"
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
export default class extends Controller {
  static targets = [
    "trigger",
    "dialog",
    "stack",
    "bar",
    "glyph",
    "input",
    "clear",
    "cancel",
    "panel",
    "results",
    "result",
    "empty",
    "status",
    "hint",
    "history",
    "historyList",
    "historyRow",
    "recent",
    "forget",
  ]
  static values = {
    src: String,
    param: { type: String, default: "q" },
    empty: String,
    error: String,
    one: String,
    other: String,
    shortcut: String,
    history: String,
    historyLimit: { type: Number, default: 5 },
    historyItems: { type: String, default: "queries" },
    anchored: Boolean,
  }

  connect() {
    this.animations = []
    this.placed = () => this.place()
    this.observer = new MutationObserver(() => {
      this.refresh()
      this.keepFocus()
    })
    this.observer.observe(this.resultsTarget, { childList: true, subtree: true })
    this.bindShortcut()
    // A search that starts on first use (helpers/lazy_controllers) holds the press until this.
    this.dispatch("connect", { cancelable: false })
  }

  disconnect() {
    this.observer.disconnect()
    document.removeEventListener("keydown", this.shortcutPressed)
    clearTimeout(this.timeout)
    this.request?.abort()
    this.returnFocus = null
    this.reset()
  }

  // The page-wide key that opens search, or refocuses its field while it is open. The trigger
  // announces it through aria-keyshortcuts and shows it in the reader's own notation.
  bindShortcut() {
    if (!this.shortcutValue) return
    const shortcut = parseShortcut(this.shortcutValue)
    this.triggerTarget.setAttribute("aria-keyshortcuts", shortcut.aria)
    if (this.hasHintTarget) this.hintTarget.textContent = shortcut.hint
    this.shortcutPressed = (event) => {
      if (event.defaultPrevented || event.isComposing || event.repeat) return
      if (!isShortcut(event, shortcut)) return
      const modal = topModalElement()
      if (modal && modal !== this.dialogTarget) return
      if (this.triggerTarget.closest("[inert]")) return
      event.preventDefault()
      this.open()
    }
    document.addEventListener("keydown", this.shortcutPressed)
  }

  // A press on the trigger opens from the trigger: when this started on that press
  // (helpers/lazy_controllers), helpers/focus arrived after it and never saw it.
  open(event) {
    // Opened during its fade: the exit is called off and the search starts over, as a dialog's does.
    if (this.closing) this.reset()
    if (this.dialogTarget.open) return this.inputTarget.focus()
    // A press of a person's: data-lc-search-open presses the trigger from a script, and what it
    // returns focus to is the element that was pressed.
    const pressed = event?.isTrusted && event.currentTarget === this.triggerTarget
    this.returnFocus = (pressed ? null : currentOpener(this.dialogTarget)) ?? this.triggerTarget
    if (this.anchoredValue) {
      this.place()
      addEventListener("resize", this.placed, { passive: true })
    }
    this.element.dataset.open = ""
    this.dialogTarget.showModal()
    this.unregisterDialog = registerDialog(this.dialogTarget, { close: () => this.close() })
    this.inputTarget.focus({ preventScroll: true })
    this.inputTarget.select()
    if (this.searched !== this.query) this.search()
    this.showHistory()
    this.refresh()
    this.grow()
  }

  close() {
    if (!this.dialogTarget.open || this.closing) return
    this.closing = true
    // Leaving, as a dialog playing its exit is (helpers/dismiss_stack): the page's shortcuts work
    // while it fades, and a key typed then isn't typed into the query.
    this.dialogTarget.setAttribute("data-closing", "")
    if (this.dialogTarget.contains(document.activeElement)) document.activeElement.blur()
    this.fade()
    const exit = this.animations
    // A search opened again meanwhile has replaced the animations: this exit was called off.
    Promise.allSettled(exit.map((animation) => animation.finished)).then(() => {
      if (this.animations === exit) this.reset()
    })
  }

  // Also runs before Turbo caches the page, so a restored page never shows search open.
  reset() {
    this.animations.forEach((animation) => animation.cancel())
    this.animations = []
    if (this.hasDialogTarget) {
      this.dialogTarget.removeAttribute("data-closing")
      this.dialogTarget.close()
    }
    this.unregisterDialog?.()
    this.unregisterDialog = null
    this.closing = false
    removeEventListener("resize", this.placed)
    delete this.element.dataset.open
  }

  // Where the anchored stack goes: the box's top, inline start, width and height, the start
  // counted from the right in right-to-left text.
  place() {
    const anchor = this.triggerTarget.closest("[data-lc-search-anchor]") ?? this.triggerTarget
    const box = anchor.getBoundingClientRect()
    const rtl = getComputedStyle(anchor).direction === "rtl"
    const style = this.dialogTarget.style
    style.setProperty("--_lc-search-top", `${box.top}px`)
    style.setProperty("--_lc-search-start", rtl ? `calc(100% - ${box.right}px)` : `${box.left}px`)
    style.setProperty("--_lc-search-width", `${box.width}px`)
    style.setProperty("--_lc-search-height", `${box.height}px`)
  }

  closed() {
    // A close event from an exit that open() called off, arriving after the new open.
    if (this.dialogTarget.open) return
    this.reset()
    this.returnFocus?.focus({ preventScroll: true })
    this.returnFocus = null
    settleFocus()
  }

  // A click anywhere on the backdrop closes search: on the dialog itself or on the bare column
  // the stack fills. So does choosing a result, which matters for links within the page and Turbo
  // visits that keep it.
  dismiss(event) {
    const { target } = event
    if (target === this.dialogTarget || target.hasAttribute("data-lc-search-dismiss")) this.close()
    else {
      const chosen = target.closest("[data-slot=search-result], a[data-slot=search-recent]")
      if (!chosen) return
      this.remember(chosen)
      this.close()
    }
  }

  // The query searched with, or the result opened, by historyItems.
  remember(row) {
    if (!this.historyValue) return
    if (this.historyItemsValue !== "results")
      return rememberQuery(this.historyValue, this.query, this.historyLimitValue)
    const text = (slot) => row.querySelector(`[data-slot=${slot}]`)?.textContent ?? ""
    rememberResult(
      this.historyValue,
      {
        url: row.getAttribute("href") ?? "",
        title: text("search-result-title") || row.textContent,
        detail: text("search-result-detail"),
      },
      this.historyLimitValue,
    )
  }

  // Where focus is in the dialog, so a swap of the results knows whether it took it.
  track(event) {
    this.inResults = this.resultsTarget.contains(event.target)
  }

  // New results replaced the row a reader had arrowed to: focus goes to the first new row, or back
  // to the field when the answer has none, instead of falling to the page.
  keepFocus() {
    if (!this.inResults || !this.dialogTarget.open) return
    if (this.resultsTarget.contains(document.activeElement)) return
    const first = this.visibleResults()[0] ?? this.inputTarget
    first.focus({ preventScroll: true })
  }

  // The bar around the field is the field's to click.
  focusInput(event) {
    if (!event.target.closest("button")) this.inputTarget.focus()
  }

  clear() {
    this.inputTarget.value = ""
    this.inputTarget.focus()
    this.input()
  }

  // Chrome's last input event of a composition still reports isComposing, so the field also sends
  // compositionend here.
  input(event) {
    if (event?.isComposing) return
    this.clearTarget.hidden = !this.inputTarget.value
    this.showHistory()
    clearTimeout(this.timeout)
    // The server answers each query, so it waits for a pause in typing.
    if (this.srcValue) this.timeout = setTimeout(() => this.search(), 150)
    else this.search()
  }

  submit(event) {
    event.preventDefault()
    this.openFirst()
  }

  // The field, the recent queries and the results are one list (helpers/listbox). Enter is the
  // form's: openFirst().
  navigate(event) {
    const options = [...this.visibleRecent(), ...this.visibleResults()]
    if (event.target === this.inputTarget) fieldKeydown(event, options, { enter: false })
    else if (options.includes(event.target)) optionKeydown(event, options, this.inputTarget)
  }

  // A recent query goes back in the field and is searched again. A recent result is a link.
  recall(event) {
    const query = event.currentTarget.querySelector("[data-slot=search-result-title]").textContent
    this.inputTarget.value = query
    this.inputTarget.focus()
    this.inputTarget.setSelectionRange(query.length, query.length)
    this.input()
  }

  forget() {
    forgetQueries(this.historyValue)
    this.inputTarget.focus()
    this.showHistory()
  }

  // The recent queries or results show while the field is empty, and only then.
  showHistory() {
    if (!this.historyValue || !this.hasHistoryTarget) return
    const results = this.historyItemsValue === "results"
    const recent = this.inputTarget.value.trim()
      ? []
      : results
        ? recentResults(this.historyValue)
        : recentQueries(this.historyValue).map((query) => ({ title: query }))
    const entries = recent.slice(0, this.historyLimitValue)
    const key = ({ url, title, detail }) => [url, title, detail].join("\t")
    const text = (row, slot) => row.querySelector(`[data-slot=${slot}]`)?.textContent
    const shown = this.recentTargets.map((row) =>
      key({
        url: results ? row.getAttribute("href") : null,
        title: text(row, "search-result-title"),
        detail: results ? text(row, "search-result-detail") : null,
      }),
    )
    if (entries.map(key).join("\n") !== shown.join("\n")) {
      this.historyListTarget.replaceChildren(
        ...entries.map(({ url, title, detail }) => {
          const row = this.historyRowTarget.content.firstElementChild.cloneNode(true)
          row.querySelector("[data-slot=search-result-title]").textContent = title
          if (results) {
            row.setAttribute("href", url)
            row.querySelector("[data-slot=search-result-detail]").textContent = detail
          }
          return row
        }),
      )
    }
    if (this.historyTarget.hidden === entries.length > 0) {
      this.historyTarget.hidden = entries.length === 0
      this.refresh()
    }
  }

  visibleRecent() {
    if (!this.hasHistoryTarget || this.historyTarget.hidden) return []
    return this.recentTargets
  }

  get query() {
    return this.inputTarget.value.normalize("NFKC").trim()
  }

  search() {
    const query = this.query
    this.searched = query
    const event = this.dispatch("query", {
      detail: { query, results: this.resultsTarget },
      cancelable: true,
    })
    if (event.defaultPrevented) return
    if (this.srcValue) this.load(query)
    else this.filter(query)
  }

  load(query) {
    this.request?.abort()
    const request = new AbortController()
    this.request = request
    const url = new URL(this.srcValue, location.href)
    url.searchParams.set(this.paramValue, query)
    this.failed = false
    this.busy(true)
    this.loading = this.fetchResults(url, request.signal)
      .then((html) => {
        if (this.request !== request) return
        this.loaded = query
        this.busy(false)
        this.resultsTarget.innerHTML = html
      })
      // A failed search shows no stale results under the new query: the panel says so.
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
        this.resultsTarget.replaceChildren()
        this.busy(false)
      })
    return this.loading
  }

  // The results, asked for again once when there was no answer or a 5xx, after up to a second at
  // random (full jitter). Any other answer is the server's word, and a failure here is the
  // panel's own inline note, which tells the app through lc-request:failed.
  async fetchResults(url, signal) {
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await fetch(url, { headers: { Accept: "text/html" }, signal })
        if (response.ok) return await response.text()
        throw Object.assign(new Error(`${url} answered ${response.status}`), {
          status: response.status,
        })
      } catch (error) {
        const answered = error.status && error.status < 500
        if (error.name === "AbortError" || answered || attempt === 1)
          throw Object.assign(error, { attempts: attempt + 1 })
        await new Promise((resolve) => setTimeout(resolve, Math.random() * 1000))
      }
    }
  }

  // While the server answers, the empty and prompt notes wait, so they never flash before results.
  busy(pending) {
    this.pending = pending
    if (pending) this.panelTarget.setAttribute("aria-busy", "true")
    else this.panelTarget.removeAttribute("aria-busy")
    this.refresh()
  }

  filter(query) {
    for (const result of this.resultTargets) {
      result.hidden = !matches(
        `${result.dataset.lcSearchKeywords ?? ""} ${result.textContent}`,
        query,
      )
    }
    this.refresh()
  }

  // Enter in the field opens the top result; while the server is still answering a newer
  // query, it waits for that answer.
  openFirst() {
    clearTimeout(this.timeout)
    if (this.srcValue && this.loaded !== this.query) {
      const query = this.query
      if (this.searched !== query) this.search()
      this.loading?.then(() => this.loaded === query && this.openFirst())
      return
    }
    this.visibleResults()[0]?.click()
  }

  visibleResults() {
    return this.resultTargets.filter((result) => result.checkVisibility())
  }

  // Groups without a visible result hide, the note shows for a query with no results or a search
  // that failed, and the status announces the count or the note.
  refresh() {
    for (const group of this.resultsTarget.querySelectorAll("[data-slot=search-group]")) {
      group.hidden = ![...group.querySelectorAll("[data-slot=search-result]")].some(
        (result) => !result.hidden,
      )
    }
    // A result counts unless it, or something between it and the results, is hidden. The panel
    // is outside them: it hides while there is nothing to show, and results that arrive later
    // must still count to show it again.
    const count = this.resultTargets.filter(
      (result) => !this.resultsTarget.contains(result.closest("[hidden]")),
    ).length
    const none = showMatches(
      { status: this.statusTarget, empty: this.emptyTarget },
      {
        count,
        searching: !this.pending && (this.failed || Boolean(this.query)),
        one: this.oneValue,
        other: this.otherValue,
        note: this.failed ? this.errorValue : this.emptyValue.replace("%{query}", this.query),
      },
    )
    const recent = this.hasHistoryTarget && !this.historyTarget.hidden
    this.panelTarget.hidden = count === 0 && !none && !recent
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
    if (this.anchoredValue) {
      this.animations = [this.panelTarget.animate(fade, { ...timing, delay: 60 })]
      return
    }
    const from = this.triggerTarget.getBoundingClientRect()
    const to = this.barTarget.getBoundingClientRect()
    const glyph = this.glyphTarget.getBoundingClientRect()
    const icon = this.triggerTarget.querySelector("svg").getBoundingClientRect()
    const insetY = Math.max((to.height - from.height) / 2, 0)
    const shiftY = from.top + from.height / 2 - (to.top + to.height / 2)
    this.animations = [
      this.barTarget.animate(
        [
          {
            clipPath: `inset(${insetY}px ${Math.max(to.right - from.right, 0)}px ${insetY}px ${Math.max(from.left - to.left, 0)}px round 999px)`,
            translate: `0 ${shiftY}px`,
          },
          { clipPath: "inset(-1.5rem round 999px)", translate: "0 0" },
        ],
        timing,
      ),
      this.glyphTarget.animate(
        [
          { translate: `${icon.left + (icon.width - glyph.width) / 2 - glyph.left}px 0` },
          { translate: "0 0" },
        ],
        timing,
      ),
      this.inputTarget.animate([{ opacity: 0 }, { opacity: 1 }], { ...timing, delay: 120 }),
      this.panelTarget.animate(fade, { ...timing, delay: 60 }),
      this.cancelTarget.animate(fade, timing),
      this.dialogTarget.animate([{ opacity: 0 }, { opacity: 1 }], {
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
      this.stackTarget.animate([{ opacity: 1 }, { opacity: 0 }], timing),
      this.dialogTarget.animate([{ opacity: 1 }, { opacity: 0 }], {
        ...timing,
        pseudoElement: "::backdrop",
      }),
    ]
  }
}
