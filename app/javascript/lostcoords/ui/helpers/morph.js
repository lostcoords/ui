// A Turbo refresh morphs the page against the server's HTML, which carries none of the state a
// controller set on its elements: an open panel, the selected tab, a placed indicator. An element
// keeps the attributes named here through a morph. One listener serves every caller.
const kept = new WeakMap()

document.addEventListener("turbo:before-morph-attribute", (event) => {
  if (kept.get(event.target)?.get(event.detail.attributeName)) event.preventDefault()
})

// Returns a function that releases the attributes, for disconnect().
export function keepThroughMorph(element, attributeNames) {
  const names = kept.get(element) ?? new Map()
  kept.set(element, names)
  for (const name of attributeNames) names.set(name, (names.get(name) ?? 0) + 1)
  return () => {
    for (const name of attributeNames) names.set(name, names.get(name) - 1)
  }
}
