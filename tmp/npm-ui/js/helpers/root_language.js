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
