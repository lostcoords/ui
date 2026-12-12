// Turbo writes the new page's lang and dir on <html> at every page render: a visit, a preview or
// a restore from its cache, a failed form's page and a page-refresh morph all pass through
// Turbo 8's PageRenderer#setLanguage. Chromium restyles every element on the page for a lang or
// dir write, even of the value the root already has, and the first read after it pays: on a visit,
// that is the whole outgoing page restyled once more just before it is dropped.
//
// Turbo writes them before any event a listener could act on, and only through the root's
// setAttribute, so the guard is an own property on that one element, never Element.prototype: a
// lang or dir write of the value the root already has is skipped. Every other write, and a real
// change of language or direction, goes through. A second copy of the kit, or a host's own guard,
// wraps the same function once.
const GUARDED = Symbol.for("lostcoords-ui.root-language")
const LANGUAGE = new Set(["lang", "dir"])

export function guardRootLanguage(root = document.documentElement) {
  if (root.setAttribute[GUARDED]) return

  const setAttribute = root.setAttribute
  const guarded = function (name, value) {
    const unchanged =
      LANGUAGE.has(String(name).toLowerCase()) && this.getAttribute(name) === String(value)
    if (!unchanged) setAttribute.call(this, name, value)
  }
  guarded[GUARDED] = true
  root.setAttribute = guarded
}
