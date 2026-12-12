import { navigableItems, navigate, rove } from "./roving_focus.js"


export function normalize(text, locale = globalThis.document?.documentElement.lang || undefined) {
  const folded = String(text ?? "").normalize("NFKC")
  try {
    return folded.toLocaleLowerCase(locale).trim()
  } catch {
    return folded.toLowerCase().trim()
  }
}

const words = (text) => text.split(/\s+/).filter(Boolean)

export function matches(text, query) {
  const haystack = normalize(text)
  return words(normalize(query)).every((word) => haystack.includes(word))
}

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

export function score(option, query) {
  const closeness = (text) => {
    let score = 0
    if (option.name === text || option.labels.includes(text)) score = 100
    else if (option.name.startsWith(text)) score = 80
    else if (option.labels.some((label) => label.startsWith(text))) score = 65
    else if (option.words.some((word) => word.startsWith(text))) score = 50
    else if (option.search.includes(text)) score = 20
    return score && score + (option.popular ? 30 : 0)
  }
  return closeness(query) || Math.min(...words(query).map(closeness))
}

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

export function fieldKeydown(
  event,
  options,
  { first = () => navigableItems(options)[0], enter = true } = {},
) {
  if (event.isComposing || event.keyCode === 229) return
  const down = event.key === "ArrowDown"
  if (!down && !(event.key === "Enter" && enter && event.target.value.trim())) return
  const option = first(event.key)
  if (!option) return

  event.preventDefault()
  if (!down) return option.click()
  if (option.getAttribute("role") === "option") rove(options, option)
  option.focus()
}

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

export function keepStop(options) {
  const list = [...options]
  const shown = (option) => navigableItems([option]).length > 0
  const stop =
    list.find((option) => option.getAttribute("tabindex") === "0" && shown(option)) ??
    list.find((option) => option.getAttribute("aria-selected") === "true" && shown(option)) ??
    list.find(shown)
  rove(list, stop)
}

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
