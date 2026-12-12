// Elements that are on the page or arrive later, by whatever means (a Turbo visit, a frame, a stream,
// a morph, a page restored from the cache, a script), found by one MutationObserver for every
// caller instead of a controller each. whenPresent(selector, attributes, found) calls found for
// each element that matches the selector now, each one added later, and each one an attribute in
// attributes is set on. found can run more than once for an element, so it must not mind.
const watchers = []
const attributes = new Set()
let observer = null

export function whenPresent(selector, watched, found) {
  watchers.push({ selector, found })
  for (const name of watched) attributes.add(name)
  observer ??= new MutationObserver(arrived)
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributeFilter: [...attributes],
  })
  for (const element of document.querySelectorAll(selector)) found(element)
}

function arrived(records) {
  for (const record of records) {
    if (record.type === "attributes") {
      for (const { selector, found } of watchers) {
        if (record.target.isConnected && record.target.matches(selector)) found(record.target)
      }
      continue
    }
    for (const node of record.addedNodes) {
      if (node.nodeType !== Node.ELEMENT_NODE || !node.isConnected) continue
      for (const { selector, found } of watchers) {
        if (node.matches(selector)) found(node)
        for (const element of node.querySelectorAll(selector)) found(element)
      }
    }
  }
}
