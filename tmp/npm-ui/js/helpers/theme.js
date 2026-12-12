
import { reportRequestFailure } from "./requests.js"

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
const keepsSystem = root.getAttribute("data-theme") === "system"
const pageColors = new Map()
const sourceColors = new WeakMap()
let delegated = false
let shown
let measuring = false
let turns = 0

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
  document.addEventListener("lc:leave", ({ detail: { incoming } }) => {
    if (incoming && root.hasAttribute(CHOICE))
      apply(themeChoice(), document, { quiet: false, wait: false })
  })
  for (const name of ["pointerover", "focusin"])
    document.addEventListener(name, (event) => {
      if (event.target.closest?.(SWITCHER))
        for (const image of document.querySelectorAll(`${ASSET}[loading="lazy"]`)) load(image)
    })
  document.addEventListener("lc:arrive", sync)
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", sync, { once: true })
  else sync()
}

export function themeChoice() {
  const choice = root.getAttribute(CHOICE)
  return CHOICES.includes(choice) ? choice : "system"
}

export function resolveTheme(choice = themeChoice()) {
  if (choice === "system") return appearance.matches ? "dark" : "light"
  return choice
}

export function setTheme(choice, { from = document } = {}) {
  if (!CHOICES.includes(choice))
    throw new Error(`Unknown theme ${JSON.stringify(choice)}; expected ${CHOICES.join(", ")}`)
  store(choice)
  return Promise.resolve(apply(choice, from))
}

function pick(choice, switcher) {
  const applied = setTheme(choice, { from: switcher })
  const url = switcher.closest("[data-lc-theme-persist-url]")?.dataset.lcThemePersistUrl
  if (url) applied.then(() => persist(switcher, url, choice))
}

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

function written(choice) {
  const forced = forcedTheme()
  if (forced) return forced
  if (darkReader()) return "dark"
  return keepsSystem && choice === "system" ? "system" : resolveTheme(choice)
}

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

function syncPageColor() {
  const meta = document.head.querySelector(PAGE_COLOR)
  if (!meta) return
  const color = colors().get(showing())
  if (!color) return measurePageColor()
  if (meta.content !== color) meta.content = color
}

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

function settings() {
  return document.querySelector(SCRIPT)?.dataset ?? {}
}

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

function store(choice) {
  try {
    if (choice === defaultChoice()) localStorage.removeItem(storageKey())
    else localStorage.setItem(storageKey(), choice)
  } catch {
  }
}
