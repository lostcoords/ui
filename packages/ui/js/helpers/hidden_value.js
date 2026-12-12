// A value a control keeps in hidden inputs: a kit component's (lc_combobox, lc_tag_input) or one
// of the app's own (a currency picker, an amount split). Its root, an element around the hidden
// inputs or a hidden input itself, carries data-lc-value, the values the server rendered as a JSON
// array; a hidden input's data-lc-label is the text it shows. Unsaved changes counts it, where it
// ignores other hidden fields (the CSRF token, _method), and a draft hands it back. The control
// dispatches input and change from a hidden input as it changes, as a field would.
//
// A draft goes back to a kit component through the component, which may start later. Any other
// root gets it here: its hidden inputs take the draft's values, names and labels in order (the
// first is copied for more, and the rest are removed), and dispatch input and change.

export const OWNED = "[data-lc-value]"
const HIDDEN = "input[type=hidden][name]"
// The roots whose component puts a draft back itself.
const COMPONENTS = ".lc-combobox, .lc-tag-input"

// What a draft hands back to a component that hasn't started yet, until it does.
const pending = new WeakMap()
const takers = []

const hiddenInputs = (root) => (root.matches(HIDDEN) ? [root] : [...root.querySelectorAll(HIDDEN)])

// [[value, label, name], …]: each named hidden input with a value, in order.
export function entriesOf(root) {
  return (
    pending.get(root) ??
    hiddenInputs(root)
      .filter((input) => input.value !== "")
      .map((input) => [input.value, input.dataset.lcLabel ?? input.value, input.name])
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
  const inputs = hiddenInputs(root)
  const input =
    inputs.find((input) => !input.disabled) ?? inputs[0] ?? root.querySelector("input[name]")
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

// A draft's entries go to the root's component, or wait until it starts; a root of the app's own
// takes them at once.
export function restoreDraft(root, entries) {
  const taker = takers.find(({ match }) =>
    typeof match === "string" ? root.matches(match) : match === root,
  )
  if (taker) taker.apply(root, entries)
  else if (root.matches(COMPONENTS)) pending.set(root, entries)
  else putBack(root, entries)
}

function putBack(root, entries) {
  // A hidden input that is its own root holds one value.
  if (root.matches(HIDDEN)) entries = entries.slice(0, 1)
  const inputs = hiddenInputs(root)
  // A root that rendered no input (no picks yet) gets new ones, named as the draft says.
  let last = inputs[0]
  entries.forEach(([value, label, name], index) => {
    let input = inputs[index]
    if (!input) {
      input = last ? last.cloneNode() : document.createElement("input")
      input.type = "hidden"
      input.removeAttribute("id")
      if (last) last.after(input)
      else root.append(input)
    }
    input.value = value
    if (name) input.name = name
    if (label !== undefined && label !== value) input.dataset.lcLabel = label
    else delete input.dataset.lcLabel
    last = input
  })
  if (!entries.length && inputs[0]) inputs[0].value = ""
  for (const input of inputs.slice(Math.max(entries.length, 1))) input.remove()
  dispatchChange(root)
}
