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
