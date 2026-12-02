import { navigableItems, navigate, rove } from "lostcoords/ui/helpers/roving_focus"

// The searchable list behind lc_search, lc_emoji_picker and every CatalogPicker: what a query
// matches, how the matches rank, the keys, and what a screen reader hears.
//
// Focus model: focus moves, never aria-activedescendant. The field keeps focus while someone types.
// ArrowDown takes it to the first option, the arrows, Home and End move it between options, a
// letter moves it by type-ahead, and ArrowUp from the first option brings it back to the field.
// Enter in the field picks the first option. A listbox of options (role=option) is one Tab stop
// (roving tabindex), and aria-selected marks the option that is the value, not the one with focus.

// The form a query and a text are compared in: NFKC folds full-width Latin (ＵＳＤ) and half-width
// kana (ｾﾝ) into the forms people type, then lower-case in the page's language.
export function normalize(text, locale = globalThis.document?.documentElement.lang || undefined) {
  return String(text ?? "")
    .normalize("NFKC")
    .toLocaleLowerCase(locale)
    .trim()
}

const words = (text) => text.split(/\s+/).filter(Boolean)

// Whether every word of the query is somewhere in the text: a rendered row's filter.
export function matches(text, query) {
  const haystack = normalize(text)
  return words(normalize(query)).every((word) => haystack.includes(word))
}

// An option as rank() compares it. name: what it is called; labels: other names that match whole;
// search: every word it is found by; popular: ranks first among equals.
export function entry({ name, labels = [], search = name, popular = false, ...rest }) {
  const text = normalize(search)
  return {
    ...rest,
    name: normalize(name),
    labels: labels.map((label) => normalize(label)).filter(Boolean),
    search: text,
    words: words(text),
    popular,
  }
}

// 0 for no match; else higher for the closer match: the whole name, a whole label, the start of the
// name, of a label, of a word, then anywhere.
export function score(option, query) {
  let score = 0
  if (option.name === query || option.labels.includes(query)) score = 100
  else if (option.name.startsWith(query)) score = 80
  else if (option.labels.some((label) => label.startsWith(query))) score = 65
  else if (option.words.some((word) => word.startsWith(query))) score = 50
  else if (option.search.includes(query)) score = 20
  return score && score + (option.popular ? 30 : 0)
}

// The entries that match, best first; among equals the popular, then the shorter name.
export function rank(entries, query) {
  query = normalize(query)
  if (!query) return []
  return entries
    .map((option) => ({ option, score: score(option, query) }))
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(b.option.popular) - Number(a.option.popular) ||
        a.option.name.length - b.option.name.length,
    )
    .map(({ option }) => option)
}

// Keydown in the field. first: the option ArrowDown lands on, the first in view by default.
// enter: false leaves Enter to the field's form.
export function fieldKeydown(event, options, { first = navigableItems(options)[0], enter = true }) {
  if (event.isComposing || event.keyCode === 229 || !first) return
  if (event.key === "ArrowDown") {
    event.preventDefault()
    if (first.getAttribute("role") === "option") rove(options, first)
    first.focus()
  } else if (event.key === "Enter" && enter && event.target.value.trim()) {
    event.preventDefault()
    first.click()
  }
}

// Keydown on an option: the arrows, Home, End and type-ahead; ArrowUp past the first option goes
// back to the field. layout: navigate()'s orientation and flow.
export function optionKeydown(event, options, field, layout = { orientation: "vertical" }) {
  const option = navigate(event, options, { wrap: false, typeahead: true, ...layout })
  if (option) {
    if (option.getAttribute("role") === "option") rove(options, option)
  } else if (event.key === "ArrowUp" && field && !event.defaultPrevented) {
    event.preventDefault()
    field.focus()
  }
  return option
}

// After the options change, the one Tab stop stays where it was if that is still shown, else goes to
// the selected option, else the first.
export function keepStop(options) {
  const shown = navigableItems(options)
  const stop =
    shown.find((option) => option.getAttribute("tabindex") === "0") ??
    shown.find((option) => option.getAttribute("aria-selected") === "true") ??
    shown[0]
  rove(options, stop)
}

// The empty note and the polite status (role=status) after a search. searching: a query is in
// effect; one and other: the status for one and for several matches, with %{count}; note: what the
// empty note and the status say for none. Returns whether there were none.
export function showMatches({ status, empty }, { count, searching, one, other = one, note }) {
  const none = searching && count === 0
  note ??= empty?.textContent.trim() ?? ""
  if (empty) {
    empty.hidden = !none
    if (none) empty.textContent = note
  }
  if (status) {
    const found = (count === 1 && one ? one : (other ?? "")).replace("%{count}", count)
    status.textContent = !searching ? "" : none ? note : found
  }
  return none
}
