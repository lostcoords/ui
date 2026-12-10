// Light, dark and system. lc_theme_script applies the stored choice before the first paint; this
// keeps it after: a pick in any lc_theme_switcher, the device's appearance while "system" is
// chosen, and a choice made in another tab. <html> carries the resolved theme (data-theme="light"
// or "dark") and the choice (data-lc-theme-choice); Turbo leaves both alone on a visit and a morph,
// and every switcher is set to the choice again after Turbo renders. An attribute is written only
// when its value changes.
//
// A page that colours the browser's bars with a pair of <meta name="theme-color"> for
// (prefers-color-scheme: light) and (prefers-color-scheme: dark) gets the chosen theme's: the kit
// points the other's media at nothing while light or dark is chosen, and gives both their own
// media back for system. A menu switcher (lc_theme_switcher variant: :menu) chooses with
// lc-menu:choose and shows the choice with aria-checked.
//
// A change dispatches lc-theme:change with { choice, theme }: from the switcher a person used, so
// an app can also save the choice on the server, or from the document when the device, another
// tab or setTheme() changed it.
//
// An app that runs its own theme switch is left alone: without lc_theme_script on the page and a
// switcher, nothing here writes to <html>. `import "lostcoords/ui"` loads this and calls
// delegateTheme; calling it again does nothing.

export const CHOICES = ["system", "light", "dark"]

const SWITCHER = "[data-lc-theme-switcher]"
const THEME_COLOR = 'meta[name="theme-color"][media]'
const SCHEME = /prefers-color-scheme:\s*(light|dark)/
const CHOICE = "data-lc-theme-choice"
const DEFAULT_KEY = "lostcoords_ui:theme"

const root = document.documentElement
const appearance = matchMedia("(prefers-color-scheme: dark)")
let delegated = false

// Each element would otherwise transition its colours at its own speed, and a shadow or a
// gradient not at all, so a switch would show light and dark mixed for a moment. This stylesheet
// joins the document for the frame that restyles the page into the new theme, and leaves at the
// next: a rule kept in the kit's CSS behind an attribute would be tried on every element in every
// restyle.
let still
let leaving = 0

export function delegateTheme() {
  if (delegated) return
  delegated = true

  document.addEventListener("change", (event) => {
    const input = event.target
    if (input.type !== "radio" || !CHOICES.includes(input.value)) return
    const switcher = input.closest(SWITCHER)
    if (switcher) setTheme(input.value, { from: switcher })
  })
  document.addEventListener("lc-menu:choose", (event) => {
    const switcher = event.target.closest?.(SWITCHER)
    if (switcher && CHOICES.includes(event.detail.value))
      setTheme(event.detail.value, { from: switcher })
  })
  appearance.addEventListener("change", () => {
    if (root.getAttribute(CHOICE) === "system") apply("system", document)
  })
  addEventListener("storage", (event) => {
    if (root.hasAttribute(CHOICE) && (event.key === null || event.key === storageKey()))
      apply(storedChoice(), document)
  })
  // A visit renders new switchers and the server's theme-color, a morph sets their radios back to
  // the server's HTML, a frame brings its own: each is set to the choice before the page paints.
  for (const name of ["turbo:render", "turbo:frame-render", "turbo:morph-element"])
    document.addEventListener(name, sync)
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", sync, { once: true })
  else sync()
}

// The choice on the page: system, light or dark. "system" when nothing applied one.
export function themeChoice() {
  const choice = root.getAttribute(CHOICE)
  return CHOICES.includes(choice) ? choice : "system"
}

// The theme a choice shows on this device: light or dark.
export function resolveTheme(choice = themeChoice()) {
  if (choice === "system") return appearance.matches ? "dark" : "light"
  return choice
}

// Applies and stores a choice, as a pick in a switcher does. from: is where lc-theme:change is
// dispatched, the document by default.
export function setTheme(choice, { from = document } = {}) {
  if (!CHOICES.includes(choice))
    throw new Error(`Unknown theme ${JSON.stringify(choice)}; expected ${CHOICES.join(", ")}`)
  store(choice)
  apply(choice, from)
}

function apply(choice, from) {
  const theme = resolveTheme(choice)
  const choiceChanged = root.getAttribute(CHOICE) !== choice
  const themeChanged = root.getAttribute("data-theme") !== theme
  if (choiceChanged) root.setAttribute(CHOICE, choice)
  if (themeChanged) withoutTransitions(() => root.setAttribute("data-theme", theme))
  sync()
  if (choiceChanged || themeChanged)
    from.dispatchEvent(
      new CustomEvent("lc-theme:change", { bubbles: true, detail: { choice, theme } }),
    )
}

// The next frame computes the new colours with the stylesheet in, so no transition starts from
// them; the frame after takes it out, when every element already has its new colour and there is
// nothing to transition. A requestAnimationFrame callback runs before its frame restyles, hence
// two. Nothing is read, so the switch forces no restyle and no layout of its own.
function withoutTransitions(write) {
  if (!still) {
    still = new CSSStyleSheet()
    still.replaceSync("*, ::before, ::after { transition: none !important; }")
  }
  if (!document.adoptedStyleSheets.includes(still))
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, still]
  write()
  cancelAnimationFrame(leaving)
  leaving = requestAnimationFrame(() => {
    leaving = requestAnimationFrame(() => {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== still)
    })
  })
}

// Every switcher's radio for the choice is checked; the rest are left as they are, since checking
// one unchecks the others of its group. A menu's radios are checked by aria-checked. The
// theme-color pair follows the theme. Before any choice is applied the page keeps what the server
// rendered.
function sync() {
  if (!root.hasAttribute(CHOICE)) return
  const choice = themeChoice()
  for (const input of document.querySelectorAll(`${SWITCHER} input[type="radio"]`)) {
    if (input.value === choice && !input.checked) input.checked = true
  }
  for (const item of document.querySelectorAll(`${SWITCHER} [role="menuitemradio"]`)) {
    const checked = String(item.value === choice)
    if (item.getAttribute("aria-checked") !== checked) item.setAttribute("aria-checked", checked)
  }
  syncThemeColor(choice)
}

// A meta keeps its own media in data-lc-theme-media, to give back for system.
function syncThemeColor(choice) {
  const theme = resolveTheme(choice)
  for (const meta of document.querySelectorAll(THEME_COLOR)) {
    const own = meta.dataset.lcThemeMedia ?? meta.getAttribute("media")
    const scheme = own.match(SCHEME)?.[1]
    if (!scheme) continue
    const media = choice === "system" ? own : scheme === theme ? "all" : "not all"
    if (meta.dataset.lcThemeMedia === undefined) meta.dataset.lcThemeMedia = own
    if (meta.getAttribute("media") !== media) meta.setAttribute("media", media)
  }
}

// lc_theme_script names its key; a page without one uses the kit's.
function storageKey() {
  return document.querySelector("script[data-lc-theme-key]")?.dataset.lcThemeKey || DEFAULT_KEY
}

function storedChoice() {
  try {
    const choice = localStorage.getItem(storageKey())
    return CHOICES.includes(choice) ? choice : "system"
  } catch {
    return "system"
  }
}

// "system" is no entry at all, so a device that never chose follows its own appearance.
function store(choice) {
  try {
    if (choice === "system") localStorage.removeItem(storageKey())
    else localStorage.setItem(storageKey(), choice)
  } catch {
    // Storage can be blocked; the page still changes.
  }
}
