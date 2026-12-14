import { composing } from "lostcoords/ui/helpers/composing"
import { normalize } from "lostcoords/ui/helpers/normalize"
import { navigableItems, navigate, rove } from "lostcoords/ui/helpers/roving_focus"

// The searchable list behind lc_search, lc_emoji_picker and every CatalogPicker: what a query
// matches, how the matches rank, the keys, and what a screen reader hears.
//
// Focus model: focus moves, never aria-activedescendant. The field keeps focus while someone types.
// ArrowDown takes it to the first option, the arrows, Home and End move it between options, a
// letter moves it by type-ahead, and ArrowUp from the first option brings it back to the field.
// Enter in the field picks the first option. A listbox of options (role=option) is one Tab stop
// (roving tabindex), and aria-selected marks the option that is the value, not the one with focus.

export { normalize }

const words = (text) => text.split(/\s+/).filter(Boolean)

// Whether every word of the query is somewhere in the text: a rendered row's filter.
function contains(text, terms) {
  const haystack = normalize(text)
  return terms.every((word) => haystack.includes(word))
}

export const matches = (text, query) => contains(text, words(normalize(query)))

// Normalize the query once. An empty filter needs no row text or label lookups.
export function filterRows(rows, query, text) {
  const terms = words(normalize(query))
  for (const row of rows) {
    const hidden = terms.length > 0 && !contains(text(row), terms)
    if (row.hidden !== hidden) row.hidden = hidden
  }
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
// name, of a label, of a word, then anywhere. A query of several words that matches nowhere as a
// phrase matches as matches() does, by every word, and ranks by its weakest one.
export function score(option, query, terms = words(query)) {
  const closeness = (text) => {
    let score = 0
    if (option.name === text || option.labels.includes(text)) score = 100
    else if (option.name.startsWith(text)) score = 80
    else if (option.labels.some((label) => label.startsWith(text))) score = 65
    else if (option.words.some((word) => word.startsWith(text))) score = 50
    else if (option.search.includes(text)) score = 20
    return score && score + (option.popular ? 30 : 0)
  }
  const phrase = closeness(query)
  if (phrase || terms.length === 1) return phrase
  let weakest = Infinity
  for (const term of terms) {
    weakest = Math.min(weakest, closeness(term))
    if (!weakest) break
  }
  return weakest
}

// The entries that match, best first; among equals the popular, then the shorter name.
export function rank(entries, query) {
  query = normalize(query)
  if (!query) return []
  const terms = words(query)
  return entries
    .map((option) => ({ option, score: score(option, query, terms) }))
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(b.option.popular) - Number(a.option.popular) ||
        a.option.name.length - b.option.name.length,
    )
    .map(({ option }) => option)
}

// Keydown in the field: ArrowDown moves to an option and Enter picks one. first: finds that option
// for the key, the first shown by default; it runs for those two keys only, since finding it reads
// the layout. enter: false leaves Enter to the field's form.
export function fieldKeydown(
  event,
  options,
  { first = () => navigableItems(options)[0], enter = true } = {},
) {
  if (composing(event)) return
  const down = event.key === "ArrowDown"
  if (!down && !(event.key === "Enter" && enter && event.target.value.trim())) return
  const option = first(event.key)
  if (!option) return

  event.preventDefault()
  if (!down) return option.click()
  if (option.getAttribute("role") === "option") rove(options, option)
  option.focus()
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
  const list = [...options]
  // Whether an option is shown reads the layout, so it is asked last and of as few as it takes.
  const shown = (option) => navigableItems([option]).length > 0
  const stop =
    list.find((option) => option.getAttribute("tabindex") === "0" && shown(option)) ??
    list.find((option) => option.getAttribute("aria-selected") === "true" && shown(option)) ??
    list.find(shown)
  rove(list, stop)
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
