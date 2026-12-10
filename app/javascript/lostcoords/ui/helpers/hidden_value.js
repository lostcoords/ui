// A value a component keeps in hidden inputs (lc_combobox, lc_tag_input). Its root's data-lc-value
// is the values the server rendered, as JSON; a hidden input's data-lc-label is the text it shows.
// Unsaved changes counts it, where it ignores other hidden fields (the CSRF token, _method), and a
// draft hands it back. The component dispatches input and change as it changes, as a field would.

export const OWNED = "[data-lc-value]"

// What a draft hands back to a component that hasn't started yet, until it does.
const pending = new WeakMap()
const takers = []

// [[value, label], …]: each named hidden input with a value, in order.
export function entriesOf(root) {
  return (
    pending.get(root) ??
    [...root.querySelectorAll("input[type=hidden][name]")]
      .filter((input) => input.value !== "")
      .map((input) => [input.value, input.dataset.lcLabel ?? input.value])
  )
}

// The values the server rendered, or null when the attribute isn't a list.
export function initialOf(root) {
  try {
    const values = JSON.parse(root.dataset.lcValue)
    return Array.isArray(values) ? values.map(String) : null
  } catch {
    return null
  }
}

export function dispatchChange(root) {
  const input =
    root.querySelector("input[type=hidden][name]:not(:disabled)") ??
    root.querySelector("input[name]")
  if (!input) return
  input.dispatchEvent(new Event("input", { bubbles: true }))
  input.dispatchEvent(new Event("change", { bubbles: true }))
}

// apply(root, entries) takes a draft back, for a root element or a selector's roots; a draft that
// came first is applied now. Returns the release.
export function takeDrafts(match, apply) {
  const taker = { match, apply }
  takers.push(taker)
  const roots = typeof match === "string" ? document.querySelectorAll(match) : [match]
  for (const root of roots) {
    const entries = pending.get(root)
    if (!entries) continue
    pending.delete(root)
    apply(root, entries)
  }
  return () => {
    const index = takers.indexOf(taker)
    if (index >= 0) takers.splice(index, 1)
  }
}

// A draft's entries go to the root's component, or wait until it starts.
export function restoreDraft(root, entries) {
  const taker = takers.find(({ match }) =>
    typeof match === "string" ? root.matches(match) : match === root,
  )
  if (taker) taker.apply(root, entries)
  else pending.set(root, entries)
}
