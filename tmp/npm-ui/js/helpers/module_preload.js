const LIST = "[data-lc-preload-modules]"

const asked = new Set()
let started = false

export function preloadModules() {
  if (started) return
  started = true
  for (const link of document.querySelectorAll('link[rel="modulepreload"]'))
    asked.add(link.getAttribute("href"))
  preloadFrom(document)
  addEventListener("turbo:render", () => preloadFrom(document))
  addEventListener("turbo:frame-render", ({ target }) => preloadFrom(target))
}

function preloadFrom(root) {
  for (const list of root.querySelectorAll(LIST)) {
    const hrefs = list.dataset.lcPreloadModules.split(" ")
    if (list.dataset.lcPreloadAfter === "use") continue
    if (list.dataset.lcPreloadAfter === "first-paint") afterFirstPaint(() => preload(hrefs))
    else preload(hrefs)
  }
}

export function preloadOnUse(identifier) {
  for (const list of document.querySelectorAll('template[data-lc-preload-after="use"]')) {
    if (list.dataset.lcPreloadController === identifier)
      preload(list.dataset.lcPreloadModules.split(" "))
  }
}

function preload(hrefs) {
  const nonce = document.querySelector("script[nonce]")?.nonce ?? ""
  for (const href of hrefs) {
    if (!href || asked.has(href)) continue
    asked.add(href)
    const link = Object.assign(document.createElement("link"), { rel: "modulepreload", href })
    if (nonce) link.nonce = nonce
    document.head.append(link)
  }
}

const FIRST_PAINT = "first-contentful-paint"

function afterFirstPaint(callback) {
  if (performance.getEntriesByName(FIRST_PAINT).length) return callback()
  new PerformanceObserver((entries, observer) => {
    if (!entries.getEntriesByName(FIRST_PAINT).length) return
    observer.disconnect()
    callback()
  }).observe({ type: "paint", buffered: true })
}
