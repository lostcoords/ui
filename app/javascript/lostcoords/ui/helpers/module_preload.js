// lc_controller_preload_tags leaves the modules a page needs, its controllers and their imports, in
// a <template data-lc-preload-modules> at the end of <body>: a list, never a script, which Turbo
// would run again on each visit with the new response's nonce under the first response's policy.
// On the first load lc_module_preload_tags' script in <head> adds the list's modulepreload links
// once the parser has reached it. After that, each page Turbo renders (a visit, Back, a refresh)
// and each frame brings its own lists, and this adds the links it hasn't added yet, with the nonce
// of the document's own scripts: the body's, and the head script's own list, which Turbo copies
// into the head without running it when it differs from the last page's. A list marked
// data-lc-preload-after="first-paint" (lc_module_preload_tags after: :first_paint) waits until the
// page has painted. One marked data-lc-preload-after="use" lists the modules of a controller the
// page starts on first use (helpers/lazy_controllers), named by data-lc-preload-controller: they are
// asked for, all at once, only as it starts (preloadOnUse). `import "lostcoords/ui"` calls
// preloadModules; calling it again does nothing.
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
