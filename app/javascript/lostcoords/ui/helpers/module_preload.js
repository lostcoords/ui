// lc_controller_preload_tags leaves the modules a page needs, its controllers and their imports, in
// a <template data-lc-preload-modules> at the end of <body>: a list, never a script, which Turbo
// would run again on each visit with the new response's nonce under the first response's policy.
// On the first load lc_module_preload_tags' script in <head> adds the list's modulepreload links
// as the parser reaches it. After that, each page Turbo renders (a visit, Back, a refresh) and each
// frame brings its own list, and this adds the links it hasn't added yet, with the nonce of the
// document's own scripts. `import "lostcoords/ui"` calls preloadModules; calling it again does
// nothing.
const LIST = "template[data-lc-preload-modules]"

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
  const nonce = document.querySelector("script[nonce]")?.nonce ?? ""
  for (const list of root.querySelectorAll(LIST)) {
    for (const href of list.dataset.lcPreloadModules.split(" ")) {
      if (!href || asked.has(href)) continue
      asked.add(href)
      const link = Object.assign(document.createElement("link"), { rel: "modulepreload", href })
      if (nonce) link.nonce = nonce
      document.head.append(link)
    }
  }
}
