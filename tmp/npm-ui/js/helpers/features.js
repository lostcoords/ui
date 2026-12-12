import { host } from "./host.js"

export const FEATURES = [
  { "selector": ".lc-tooltip", "module": "./tooltip.js", "start": "delegateTooltips" },
  { "selector": "details.lc-collapsible", "module": "./collapsible.js", "start": "delegateCollapsibles", "hold": ["click"] },
  { "selector": "form[data-lc-validate]", "module": "./validate.js", "start": "delegateValidation", "hold": ["input", "change"] },
  { "selector": "form[data-lc-warn-unsaved], form[data-lc-draft]", "module": "./unsaved.js", "start": "guardUnsaved", "hold": ["input", "change"] },
  { "selector": "[data-lc-autofocus]", "module": "./autofocus.js", "start": "delegateAutofocus" },
  { "selector": "[data-lc-poll]", "module": "./poll.js", "start": "startPolling" },
  { "selector": "turbo-cable-stream-source[signed-stream-name]", "module": "./stream_sync.js", "start": "watchStreams" },
  { "selector": "script[data-lc-theme-key], [data-lc-theme-switcher]", "module": "./theme.js", "start": "delegateTheme", "hold": ["change", "lc-menu:choose", "lc-menu:check", "click"] },
  { "selector": "[data-lc-transition-name], meta[data-lc-view-transition]", "module": "./view_transition.js", "start": "delegateViewTransitions" },
  { "selector": "form[data-lc-autosubmit]", "module": "./autosubmit.js", "start": "delegateAutosubmit", "hold": ["input", "change"] },
  { "selector": "form[data-lc-optimistic]", "module": "./optimistic.js", "start": "delegateOptimistic", "hold": ["submit"] },
  { "selector": ".lc-tag-input", "module": "./tag_input.js", "start": "delegateTagInputs", "hold": ["focusin", "input", "click"] },
  { "selector": "[data-lc-available-at]", "module": "./cooldown.js", "start": "delegateCooldowns" },
  { "selector": "form[enctype='multipart/form-data']", "module": "./upload_progress.js", "hold": ["request"] },
  { "selector": "img[data-slot='avatar-image']", "module": "./avatar_photo.js", "start": "delegateAvatarPhotos" },
  { "selector": "[data-lc-in-view-watch]", "module": "./in_view.js", "start": "delegateInView" },
  { "selector": "[data-lc-dialog-open], [data-lc-dialog-close]", "module": "./dialog_openers.js", "start": "delegateDialogs", "hold": ["click"] },
  { "selector": "[data-lc-search-open]", "module": "./search_openers.js", "start": "delegateSearchOpeners", "hold": ["click"] },
  { "selector": "[data-lc-hotkey], #lc-hotkeys, [data-lc-dialog-open='lc-hotkeys']", "module": "./hotkeys.js", "start": "delegateHotkeys", "hold": ["keydown", "click"] },
  { "selector": "[data-turbo-confirm]", "module": "./confirm.js" },
  { "selector": "turbo-frame[data-lc-modal-frame]", "module": "./modal_prefetch.js", "start": "delegateModalPrefetch" },
  { "selector": "dialog[data-lc-sheet-open]", "module": "./modal_frame.js" },
  { "selector": ".lc-lazy-frame, .lc-infinite-scroll", "module": "./lazy_frame.js", "start": "delegateLazyFrames", "hold": ["request", "click"] },
  { "selector": "[data-lc-lazy-controller]", "module": "./lazy_controllers.js", "start": "delegateLazyControllers", "hold": ["click", "change", "keydown"] },
  { "selector": "[data-lc-list-motion], [data-lc-roll]", "module": "./list_motion.js", "start": "delegateListMotion" },
  { "selector": "template[data-lc-toast-hold]", "module": "./toast_hold.js", "start": "delegateToastHolds" },
  { "selector": "[data-lc-menu], [data-lc-popover]", "module": "./panels.js", "start": "delegatePanels", "hold": ["click"] }
]

const FIELD = "input, textarea, select, [contenteditable]:not([contenteditable='false'])"

const pending = new Set(FEATURES)
const loading = new Map()
const held = []
const waiting = new Map()
const holding = new Map()
const selectorOf = (features) => [...features].map(({ selector }) => selector).join(", ")
let pendingSelector = selectorOf(pending)
const observed = () => ({
  childList: true,
  subtree: true,
  attributeFilter: [...new Set(pendingSelector.match(/(?<=\[)[\w-]+/g))],
})
let observer = null
let replaying = false
let leaving = false
const arrival = performance.getEntriesByType?.("navigation")[0]?.type ?? "navigate"

export function startFeatures() {
  if (observer) return
  observer = new MutationObserver(added)
  observer.observe(document.documentElement, observed())
  document.addEventListener("lc:arrive", ({ detail }) => {
    if (detail.kind === "morph" && detail.target === document) find(document.documentElement)
  })
  find(document.documentElement)
}

export async function started() {
  while (loading.size || waiting.size)
    await Promise.allSettled([...loading.values(), ...waiting.values()])
}

export function holdUntil(done, { hold: types, claims }, event) {
  const entry = { hold: types, claims }
  for (const type of types) hold(type, 1)
  if (event) {
    event.stopImmediatePropagation()
    event.preventDefault()
    held.push({ features: new Set([entry]), event })
  }
  const settled = Promise.resolve(done)
    .catch(() => {})
    .finally(() => {
      waiting.delete(entry)
      for (const type of types) hold(type, -1)
      replay(entry)
    })
  waiting.set(entry, settled)
  return settled
}

export function arrivedBy() {
  return host.action ?? arrival
}

function added(records) {
  for (const { type, target, addedNodes } of records) {
    if (type === "attributes") {
      if (target.isConnected) find(target, false)
      continue
    }
    for (const node of addedNodes) {
      if (node.nodeType === Node.ELEMENT_NODE && node.isConnected) find(node)
    }
  }
}

function find(root, deep = true) {
  const has = (selector) => root.matches(selector) || (deep && root.querySelector(selector))
  if (!pendingSelector || !has(pendingSelector)) return
  for (const feature of pending) {
    if (has(feature.selector)) load(feature)
  }
}

function load(feature) {
  pending.delete(feature)
  pendingSelector = selectorOf(pending)
  if (pending.size) observer.observe(document.documentElement, observed())
  else observer.disconnect()
  for (const type of feature.hold ?? []) hold(type, 1)
  if (!loading.size) addEventListener("beforeunload", leave)
  const loaded = Promise.all([import(feature.module), host.adapter(feature.module)])
    .then(([module]) => module[feature.start]?.())
    .catch((error) => {
      pending.add(feature)
      pendingSelector = selectorOf(pending)
      observer.observe(document.documentElement, observed())
      if (!leaving) reportError(error)
    })
    .finally(() => {
      loading.delete(feature)
      if (!loading.size) removeEventListener("beforeunload", leave)
      for (const type of feature.hold ?? []) hold(type, -1)
      replay(feature)
    })
  loading.set(feature, loaded)
}

function leave() {
  leaving = true
  for (const type of ["pageshow", "pointerdown", "keydown"])
    addEventListener(type, stay, { capture: true, once: true })
}

function stay() {
  leaving = false
}


const eventOf = (type) => (type === "request" ? host.requestEvent : type)

function hold(type, change) {
  type = eventOf(type)
  if (!type) return
  const count = (holding.get(type) ?? 0) + change
  holding.set(type, count)
  if (count === 1 && change > 0) addEventListener(type, intercept, { capture: true })
  if (count === 0) removeEventListener(type, intercept, { capture: true })
}

function intercept(event) {
  if (replaying) return
  const features = [...loading.keys(), ...waiting.keys()].filter(
    (feature) =>
      feature.hold?.some((type) => eventOf(type) === event.type) &&
      (feature.claims ? feature.claims(event) : claims(feature, event)),
  )
  if (!features.length) return
  event.stopImmediatePropagation()
  event.preventDefault()
  held.push({ features: new Set(features), event })
}

function claims(feature, event) {
  const target = event.target
  if (event.type === "keydown")
    return event.key?.length === 1 && event.key !== " " && !target.closest?.(FIELD)
  return Boolean(target.closest?.(feature.selector) || target.form?.matches(feature.selector))
}

function replay(feature) {
  for (const entry of held) entry.features.delete(feature)
  const events = held.filter((entry) => !entry.features.size).map(({ event }) => event)
  if (!events.length) return
  held.splice(0, held.length, ...held.filter((entry) => entry.features.size))
  replaying = true
  try {
    for (const event of events) {
      const { target } = event
      let prevented = false
      if (target.isConnected && event.type === "submit") target.requestSubmit(event.submitter)
      else if (target.isConnected) {
        const again = new event.constructor(event.type, event)
        target.dispatchEvent(again)
        prevented = again.defaultPrevented
      }
      if (event.type === host.requestEvent && !prevented) event.detail.resume()
    }
  } finally {
    replaying = false
  }
}
