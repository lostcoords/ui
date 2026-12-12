// Light, dark and system. lc_theme_script applies the stored choice before the first paint; this
// keeps it after: a pick in any lc_theme_switcher, the device's appearance while "system" is
// chosen, and a choice made in another tab. <html> carries the theme it shows (data-theme="light"
// or "dark") and the choice (data-lc-theme-choice); Turbo leaves both alone on a visit and a morph,
// and every switcher is set to the choice again after Turbo renders. An attribute is written only
// when its value changes.
//
// What the page shows can differ from the choice: a page's own theme (lc_theme_script force:,
// a <meta name="lc-theme"> that each Turbo visit brings or takes away with its <head>), then Dark
// Reader's dark mode where lc_theme_script(dark_reader: true) asks for it. A server that renders
// data-theme="system" itself, with no lc_theme_script, has the stylesheet follow the device; the
// page keeps "system" there, so the HTML stays the same for every reader.
//
// A page that colours the browser's bars with a pair of <meta name="theme-color"> for
// (prefers-color-scheme: light) and (prefers-color-scheme: dark) gets the shown theme's: the kit
// points the other's media at nothing while the page doesn't follow the device, and gives both
// their own media back when it does. One lc_theme_color_meta_tag takes the page's background
// instead, read once per theme after a frame has drawn it. A menu switcher (variant: :menu)
// chooses with lc-menu:choose and shows the choice with aria-checked; a toggle (variant: :toggle)
// flips light and dark on a press and is aria-pressed while the page is dark, and a menu's switch
// row (variant: :switch) does the same through lc-menu:check and aria-checked.
//
// An image only one theme shows (a dark logo, hidden and lazy in the light theme) is marked
// data-lc-theme-asset="dark" or "light". A pointer over a switcher or focus in one starts loading
// them, and a switch into their theme waits until they have decoded, for one second at most, so
// the page never turns with its logo blank for a round trip.
//
// A change dispatches lc-theme:change with { choice, theme }: from the switcher a person used, so
// an app can also save the choice on the server, or from the document when the device, another
// tab, a visit or setTheme() changed it.
//
// A switcher with data-lc-theme-persist-url (lc_theme_switcher persist_url:) also saves what a
// person picks on the server, for an app whose anonymous HTML is cached and so can't render the
// choice: the page changes at once, and then the choice is sent in the background as a PATCH of
// `theme=<choice>` to that address, with the CSRF token when the page has one and the cookies of
// the page. A failure raises the request-failure toast, with Retry, once the layout has one.
//
// A page whose theme-color is one lc_theme_color_meta_tag can name the element whose background
// the bars follow, instead of the body's: data-lc-theme-color-source on a hero. The page's own
// element wins while it is on the page, read once per theme like the body.
//
// An app that runs its own theme switch is left alone: without lc_theme_script on the page and a
// switcher, nothing here writes to <html>. `import "lostcoords/ui"` loads this and calls
// delegateTheme; calling it again does nothing.

import { reportRequestFailure } from "lostcoords/ui/helpers/requests"

export const CHOICES = ["system", "light", "dark"]

const SWITCHER = "[data-lc-theme-switcher]"
const TOGGLE = 'button[data-lc-theme-switcher="toggle"]'
const SWITCH = '[data-lc-theme-switcher="switch"]'
const THEME_COLOR = 'meta[name="theme-color"][media]'
const PAGE_COLOR = 'meta[name="theme-color"][data-lc-theme-color]'
const COLOR_SOURCE = "[data-lc-theme-color-source]"
const FORCED = 'meta[name="lc-theme"]'
const SCRIPT = "script[data-lc-theme-key]"
const SCHEME = /prefers-color-scheme:\s*(light|dark)/
const CHOICE = "data-lc-theme-choice"
const DARK_READER = "data-darkreader-scheme"
const DEFAULT_KEY = "lostcoords_ui:theme"
const ASSET = "img[data-lc-theme-asset]"
const ASSET_WAIT = 1000

const root = document.documentElement
const appearance = matchMedia("(prefers-color-scheme: dark)")
// The server rendered "system" and left it to the stylesheet: no script resolved it before this.
const keepsSystem = root.getAttribute("data-theme") === "system"
// The background found in each theme, for the body and for each element that was the source.
const pageColors = new Map()
const sourceColors = new WeakMap()
let delegated = false
let shown
let measuring = false
let turns = 0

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
  shown = showing()

  document.addEventListener("change", (event) => {
    const input = event.target
    if (input.type !== "radio" || !CHOICES.includes(input.value)) return
    const switcher = input.closest(SWITCHER)
    if (switcher) pick(input.value, switcher)
  })
  document.addEventListener("lc-menu:choose", (event) => {
    const switcher = event.target.closest?.(SWITCHER)
    if (switcher && CHOICES.includes(event.detail.value)) pick(event.detail.value, switcher)
  })
  document.addEventListener("lc-menu:check", (event) => {
    const item = event.target.closest?.(SWITCH)
    if (item) pick(event.detail.checked ? "dark" : "light", item)
  })
  document.addEventListener("click", (event) => {
    const toggle = event.target.closest?.(TOGGLE)
    if (toggle && !toggle.disabled) pick(showing() === "dark" ? "light" : "dark", toggle)
  })
  appearance.addEventListener("change", () => {
    if (root.getAttribute(CHOICE) === "system") apply("system", document)
  })
  addEventListener("storage", (event) => {
    if (root.hasAttribute(CHOICE) && (event.key === null || event.key === storageKey()))
      apply(storedChoice(), document)
  })
  if (followsDarkReader())
    new MutationObserver(() => apply(themeChoice(), document)).observe(root, {
      attributeFilter: [DARK_READER],
    })
  // Turbo has merged the arriving page's <head> by now, and with it any theme of its own. Its
  // body is new, so nothing of it can transition and the stylesheet that stills them isn't needed.
  document.addEventListener("lc:leave", ({ detail: { incoming } }) => {
    if (incoming && root.hasAttribute(CHOICE))
      apply(themeChoice(), document, { quiet: false, wait: false })
  })
  // A pointer over a switcher or focus in one starts loading the other theme's images, so a press
  // seldom waits for them.
  for (const name of ["pointerover", "focusin"])
    document.addEventListener(name, (event) => {
      if (event.target.closest?.(SWITCHER))
        for (const image of document.querySelectorAll(`${ASSET}[loading="lazy"]`)) load(image)
    })
  // A visit renders new switchers and the server's theme-color, a morph sets their radios back to
  // the server's HTML, a frame brings its own: each is set to the choice before the page paints.
  // A render, a page morph or a frame.
  document.addEventListener("lc:arrive", sync)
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
// dispatched, the document by default. The page changes at once, or once the new theme's own
// images have loaded (data-lc-theme-asset); the promise resolves when it has.
export function setTheme(choice, { from = document } = {}) {
  if (!CHOICES.includes(choice))
    throw new Error(`Unknown theme ${JSON.stringify(choice)}; expected ${CHOICES.join(", ")}`)
  store(choice)
  return Promise.resolve(apply(choice, from))
}

// A person's pick in a switcher: applied, then sent to the server where the switcher has an address
// for it.
function pick(choice, switcher) {
  const applied = setTheme(choice, { from: switcher })
  const url = switcher.closest("[data-lc-theme-persist-url]")?.dataset.lcThemePersistUrl
  if (url) applied.then(() => persist(switcher, url, choice))
}

// The choice goes to the server as a form field, as a form of the app's own would send it; the
// request outlives a visit that follows it.
async function persist(switcher, url, choice) {
  const body = new FormData()
  body.set("theme", choice)
  const headers = { Accept: "text/vnd.turbo-stream.html, text/html, application/xhtml+xml" }
  const token = document.querySelector('meta[name="csrf-token"]')?.content
  if (token) headers["X-CSRF-Token"] = token
  const retry = () => persist(switcher, url, choice)
  try {
    const response = await fetch(url, { method: "PATCH", body, headers, keepalive: true })
    if (response.ok) return
    const status = response.status
    reportRequestFailure(switcher, {
      kind: status === 429 ? "throttled" : "server",
      status,
      url,
      retry,
    })
  } catch {
    reportRequestFailure(switcher, { kind: "network", url, retry })
  }
}

// A switch to a theme whose own images haven't loaded waits for them, up to ASSET_WAIT; a later
// switch wins over one still waiting. A visit's switch doesn't wait: its page is new.
function apply(choice, from, { quiet = true, wait = true } = {}) {
  const turn = ++turns
  const theme = written(choice)
  const next = theme === "system" ? resolveTheme("system") : theme
  const loading = wait && next !== showing() ? unloaded(next) : []
  if (!loading.length) return show(choice, theme, from, quiet)
  const loaded = Promise.allSettled(loading.map((image) => image.decode()))
  const late = new Promise((resolve) => setTimeout(resolve, ASSET_WAIT))
  return Promise.race([loaded, late]).then(() => {
    if (turn === turns) show(choice, written(choice), from, quiet)
  })
}

// A theme's images that the page hasn't loaded, set loading now: a lazy image hidden in this
// theme would otherwise wait until the switch shows it.
function unloaded(theme) {
  const images = [...document.querySelectorAll(`${ASSET}[data-lc-theme-asset="${theme}"]`)]
  return images.filter((image) => !image.complete && load(image))
}

function load(image) {
  if (image.loading === "lazy") image.loading = "eager"
  return image
}

function show(choice, theme, from, quiet) {
  const choiceChanged = root.getAttribute(CHOICE) !== choice
  if (choiceChanged) root.setAttribute(CHOICE, choice)
  if (root.getAttribute("data-theme") !== theme) {
    if (quiet) withoutTransitions(() => root.setAttribute("data-theme", theme))
    else root.setAttribute("data-theme", theme)
  }
  const before = shown
  shown = showing()
  sync()
  if (choiceChanged || shown !== before)
    from.dispatchEvent(
      new CustomEvent("lc-theme:change", { bubbles: true, detail: { choice, theme: shown } }),
    )
}

// What data-theme holds for a choice: the page's own theme, Dark Reader's dark, "system" where the
// server left it to the stylesheet, or the theme the choice resolves to.
function written(choice) {
  const forced = forcedTheme()
  if (forced) return forced
  if (darkReader()) return "dark"
  return keepsSystem && choice === "system" ? "system" : resolveTheme(choice)
}

// The theme on screen: light or dark.
function showing() {
  const theme = root.getAttribute("data-theme")
  return theme === "light" || theme === "dark" ? theme : resolveTheme("system")
}

function forcedTheme() {
  const theme = document.head.querySelector(FORCED)?.content
  return theme === "light" || theme === "dark" ? theme : null
}

function darkReader() {
  return followsDarkReader() && root.getAttribute(DARK_READER) === "dark"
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
// one unchecks the others of its group. A menu's radios are checked by aria-checked; a toggle is
// pressed, and a switch row checked, while the page is dark. The theme-color pair follows the
// theme. Before any choice is applied the page keeps what the server rendered.
function sync() {
  if (!root.hasAttribute(CHOICE)) return
  const choice = themeChoice()
  const dark = String(showing() === "dark")
  for (const input of document.querySelectorAll(`${SWITCHER} input[type="radio"]`)) {
    if (input.value === choice && !input.checked) input.checked = true
  }
  for (const item of document.querySelectorAll(`${SWITCHER} [role="menuitemradio"]`))
    mark(item, "aria-checked", String(item.value === choice))
  for (const toggle of document.querySelectorAll(TOGGLE)) mark(toggle, "aria-pressed", dark)
  for (const item of document.querySelectorAll(SWITCH)) mark(item, "aria-checked", dark)
  syncThemeColor(choice)
  syncPageColor()
}

function mark(element, name, value) {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value)
}

// A meta keeps its own media in data-lc-theme-media, to give back while the page follows the
// device.
function syncThemeColor(choice) {
  const theme = showing()
  const follows = choice === "system" && !forcedTheme() && !darkReader()
  for (const meta of document.querySelectorAll(THEME_COLOR)) {
    const own = meta.dataset.lcThemeMedia ?? meta.getAttribute("media")
    const scheme = own.match(SCHEME)?.[1]
    if (!scheme) continue
    const media = follows ? own : scheme === theme ? "all" : "not all"
    if (meta.dataset.lcThemeMedia === undefined) meta.dataset.lcThemeMedia = own
    if (meta.getAttribute("media") !== media) meta.setAttribute("media", media)
  }
}

// The page's background in each theme, read once the frame that drew it has painted, so the read
// costs no restyle; after that, a switch or a visit writes the colour it knows at once.
function syncPageColor() {
  const meta = document.head.querySelector(PAGE_COLOR)
  if (!meta) return
  const color = colors().get(showing())
  if (!color) return measurePageColor()
  if (meta.content !== color) meta.content = color
}

// The element the bars follow, and the colours known for it: the page's own source, or the body.
function colorSource() {
  return document.querySelector(COLOR_SOURCE) ?? document.body
}

function colors(source = colorSource()) {
  if (source === document.body) return pageColors
  if (!sourceColors.has(source)) sourceColors.set(source, new Map())
  return sourceColors.get(source)
}

function measurePageColor() {
  if (measuring) return
  measuring = true
  requestAnimationFrame(() =>
    setTimeout(() => {
      measuring = false
      const source = colorSource()
      const color = getComputedStyle(source).backgroundColor
      if (color === "rgba(0, 0, 0, 0)" || color === "transparent") return
      colors(source).set(showing(), color)
      syncPageColor()
    }),
  )
}

// lc_theme_script names its key, its default and whether Dark Reader counts.
function settings() {
  return document.querySelector(SCRIPT)?.dataset ?? {}
}

// lc_theme_script(dark_reader: true) renders data-lc-theme-dark-reader.
function followsDarkReader() {
  return settings().lcThemeDarkReader !== undefined
}

function storageKey() {
  return settings().lcThemeKey || DEFAULT_KEY
}

function defaultChoice() {
  const choice = settings().lcThemeDefault
  return CHOICES.includes(choice) ? choice : "system"
}

function storedChoice() {
  try {
    const choice = localStorage.getItem(storageKey())
    return CHOICES.includes(choice) ? choice : defaultChoice()
  } catch {
    return defaultChoice()
  }
}

// The default is no entry at all, so a device that never chose follows it, system by default.
function store(choice) {
  try {
    if (choice === defaultChoice()) localStorage.removeItem(storageKey())
    else localStorage.setItem(storageKey(), choice)
  } catch {
    // Storage can be blocked; the page still changes.
  }
}
