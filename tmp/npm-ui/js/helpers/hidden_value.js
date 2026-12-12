
export const OWNED = "[data-lc-value]"
const HIDDEN = "input[type=hidden][name]"
const COMPONENTS = ".lc-combobox, .lc-tag-input"

const pending = new WeakMap()
const takers = []

const hiddenInputs = (root) => (root.matches(HIDDEN) ? [root] : [...root.querySelectorAll(HIDDEN)])

export function entriesOf(root) {
  return (
    pending.get(root) ??
    hiddenInputs(root)
      .filter((input) => input.value !== "")
      .map((input) => [input.value, input.dataset.lcLabel ?? input.value, input.name])
  )
}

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

export function restoreDraft(root, entries) {
  const taker = takers.find(({ match }) =>
    typeof match === "string" ? root.matches(match) : match === root,
  )
  if (taker) taker.apply(root, entries)
  else if (root.matches(COMPONENTS)) pending.set(root, entries)
  else putBack(root, entries)
}

function putBack(root, entries) {
  if (root.matches(HIDDEN)) entries = entries.slice(0, 1)
  const inputs = hiddenInputs(root)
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
