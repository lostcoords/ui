// Resolves the kit's own module names (lostcoords/ui/...) to their files, as the importmap does in
// the browser, so a unit test can load a helper that imports another.
const root = new URL("../../packages/ui/js/", import.meta.url)

export function resolve(specifier, context, next) {
  if (specifier.startsWith("lostcoords/ui/"))
    return next(new URL(`${specifier.slice("lostcoords/ui/".length)}.js`, root).href, context)
  return next(specifier, context)
}
