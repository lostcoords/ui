import { composing } from "lostcoords/ui/helpers/composing"
import { host } from "lostcoords/ui/helpers/host"

// The document-level helpers `import "lostcoords/ui"` loads only once the page has their markup,
// as Stimulus loads a controller the first time its data-controller appears: a page pays for the
// features it shows. Each feature's selector finds its markup and its module's start function, if
// it has one, begins listening on the document. The page is checked as this starts, and then each
// element added later, by whatever means (a Turbo visit, a frame, a stream, a morph, a script),
// through one MutationObserver, which lets go once every feature has loaded. The observer also hears
// the attributes the selectors still waiting name, so an element a script or a morph marks later
// (data-lc-in-view-watch, data-lc-hotkey) brings its feature too; a morph that only adds a class is
// checked after it. A module is imported once and started once.
//
// Markup that arrives by a stream or a frame can be pressed before its module has arrived. While a
// feature loads, the events its "hold" lists are held, on its markup (on any element outside a
// field for keydown, which a hotkey anywhere can answer), and dispatched again at the same target
// once it has started, so the first press, key or keystroke isn't lost. An event two loading
// features claim waits for both: the button that opens lc_hotkeys_dialog waits for the dialog
// openers and for the hotkeys, which fill the list as it opens. A held submit is sent again with
// requestSubmit. A copy button isn't one of these: its click must reach the clipboard while it
// still counts as the person's, so `import "lostcoords/ui"` starts it at once.
//
// A held request (host.requestEvent) pauses the host's request (Turbo waits for detail.resume), and it
// goes on once the feature has started: a lazy frame's answer, or its failure, never arrives before
// the module that handles it. Both lazy frames load as they come into view, an IntersectionObserver
// task after their markup is on the page, so their requests always start after this is listening.
//
// lc_controller_preload_tags reads FEATURES too (Lostcoords::Ui::Features), so the modules the
// rendered page needs are preloaded with its controllers. Keep the list strict JSON, and each
// selector one element with a class, an attribute or an id: the server matches it tag by tag.
// biome-ignore format: Lostcoords::Ui::Features reads this list as JSON
export const FEATURES = [
  { "selector": ".lc-tooltip", "module": "lostcoords/ui/helpers/tooltip", "start": "delegateTooltips" },
  { "selector": "details.lc-collapsible", "module": "lostcoords/ui/helpers/collapsible", "start": "delegateCollapsibles", "hold": ["click"] },
  { "selector": "form[data-lc-validate]", "module": "lostcoords/ui/helpers/validate", "start": "delegateValidation", "hold": ["input", "change"] },
  { "selector": "form[data-lc-warn-unsaved], form[data-lc-draft]", "module": "lostcoords/ui/helpers/unsaved", "start": "guardUnsaved", "hold": ["input", "change"] },
  { "selector": "[data-lc-autofocus]", "module": "lostcoords/ui/helpers/autofocus", "start": "delegateAutofocus" },
  { "selector": "[data-lc-poll]", "module": "lostcoords/ui/helpers/poll", "start": "startPolling" },
  { "selector": "turbo-cable-stream-source[signed-stream-name], [hx-sse\\:connect]", "module": "lostcoords/ui/helpers/stream_sync", "start": "watchStreams" },
  { "selector": "script[data-lc-theme-key], [data-lc-theme-switcher]", "module": "lostcoords/ui/helpers/theme", "start": "delegateTheme", "hold": ["change", "lc-menu:choose", "lc-menu:check", "click"] },
  { "selector": "[data-lc-transition-name], meta[data-lc-view-transition]", "module": "lostcoords/ui/helpers/view_transition", "start": "delegateViewTransitions" },
  { "selector": "form[data-lc-autosubmit]", "module": "lostcoords/ui/helpers/autosubmit", "start": "delegateAutosubmit", "hold": ["input", "change"] },
  { "selector": "form[data-lc-optimistic]", "module": "lostcoords/ui/helpers/optimistic", "start": "delegateOptimistic", "hold": ["submit"] },
  { "selector": ".lc-tag-input", "module": "lostcoords/ui/helpers/tag_input", "start": "delegateTagInputs", "hold": ["focusin", "input", "click"] },
  { "selector": "[data-lc-available-at]", "module": "lostcoords/ui/helpers/cooldown", "start": "delegateCooldowns" },
  { "selector": "form[enctype='multipart/form-data']", "module": "lostcoords/ui/helpers/upload_progress", "hold": ["request"] },
  { "selector": "img[data-slot='avatar-image']", "module": "lostcoords/ui/helpers/avatar_photo", "start": "delegateAvatarPhotos" },
  { "selector": "[data-lc-in-view-watch]", "module": "lostcoords/ui/helpers/in_view", "start": "delegateInView" },
  { "selector": "[data-lc-dialog-open], [data-lc-dialog-close]", "module": "lostcoords/ui/helpers/dialog_openers", "start": "delegateDialogs", "hold": ["click"] },
  { "selector": "[data-lc-search-open]", "module": "lostcoords/ui/helpers/search_openers", "start": "delegateSearchOpeners", "hold": ["click"] },
  { "selector": "[data-lc-hotkey], #lc-hotkeys, [data-lc-dialog-open='lc-hotkeys']", "module": "lostcoords/ui/helpers/hotkeys", "start": "delegateHotkeys", "hold": ["keydown", "click"] },
  { "selector": "[data-turbo-confirm]", "module": "lostcoords/ui/helpers/confirm" },
  { "selector": "turbo-frame[data-lc-modal-frame]", "module": "lostcoords/ui/helpers/modal_prefetch", "start": "delegateModalPrefetch" },
  { "selector": "dialog[data-lc-sheet-open]", "module": "lostcoords/ui/helpers/modal_frame" },
  { "selector": "a[data-lc-remote-dialog]:not([target]):not([download])", "module": "lostcoords/ui/helpers/remote_dialog", "start": "delegateRemoteDialogs", "hold": ["click"], "ordinaryLink": true },
  { "selector": ".lc-lazy-frame, .lc-infinite-scroll", "module": "lostcoords/ui/helpers/lazy_frame", "start": "delegateLazyFrames", "hold": ["request", "click"] },
  { "selector": "[data-lc-lazy-controller]", "module": "lostcoords/ui/helpers/lazy_controllers", "start": "delegateLazyControllers", "hold": ["click", "change", "keydown"] },
  { "selector": "[data-lc-list-motion], [data-lc-roll]", "module": "lostcoords/ui/helpers/list_motion", "start": "delegateListMotion" },
  { "selector": "template[data-lc-toast-hold]", "module": "lostcoords/ui/helpers/toast_hold", "start": "delegateToastHolds" },
  { "selector": "[data-lc-menu], [data-lc-popover]", "module": "lostcoords/ui/helpers/panels", "start": "delegatePanels", "hold": ["click"] }
]

const FIELD = "input, textarea, select, [contenteditable]:not([contenteditable='false'])"

const pending = new Set(FEATURES)
const loading = new Map()
const held = []
// What holdUntil holds, each until its promise settles.
const waiting = new Map()
const holding = new Map()
const selectorOf = (features) => [...features].map(({ selector }) => selector).join(", ")
let pendingSelector = selectorOf(pending)
// The attributes the waiting features' selectors name ("[data-lc-poll]" names data-lc-poll).
const observed = () => ({
  childList: true,
  subtree: true,
  attributeFilter: [...new Set(pendingSelector.match(/(?<=\[)[\w-]+/g))],
})
let observer = null
let replaying = false
let leaving = false
const arrival = performance.getEntriesByType?.("navigation")[0]?.type ?? "navigate"

// A host built by a bundler can't import a module by a name the browser resolves, so it hands the
// features the module loaders its build wrote (helpers/hosts/controllers: a function per module, with
// the path spelled in it) and the features that load a controller of their own. A feature with no
// loader is left out: it is a Turbo module, which the bundler host doesn't carry.
//
// A module is known by its id, its file's name: `bin/build npm` rewrites "lostcoords/ui/helpers/tooltip"
// to the path from the file it is written in, which differs between this list and the loaders'
// ("./tooltip.js", "../tooltip.js"), so no name is compared as spelled.
const loaders = new Map()
const idOf = (name) => name.slice(name.lastIndexOf("/") + 1).replace(/\.js$/, "")
export function bundled(modules, more = []) {
  for (const [name, load] of Object.entries(modules)) loaders.set(idOf(name), load)
  for (const feature of [...pending])
    if (!loaders.has(idOf(feature.module))) pending.delete(feature)
  for (const feature of more) pending.add(feature)
  pendingSelector = selectorOf(pending)
  if (!observer) return
  if (pending.size) observer.observe(document.documentElement, observed())
  find(document.documentElement)
}

export function startFeatures() {
  if (observer) return
  observer = new MutationObserver(added)
  observer.observe(document.documentElement, observed())
  document.addEventListener("lc:arrive", ({ detail }) => {
    if (detail.kind === "morph" && detail.target === document) find(document.documentElement)
  })
  find(document.documentElement)
}

// Resolves once every feature the page's markup has asked for so far has started; a system test
// waits for it before it acts: `await import("lostcoords/ui").then((ui) => ui.started())`.
export async function started() {
  while (loading.size || waiting.size)
    await Promise.allSettled([...loading.values(), ...waiting.values()])
}

// Holds the events of the types hold lists that claims(event) takes until done settles, then
// dispatches them again at their targets, as a loading feature's are; event, if given, is the first.
// helpers/lazy_controllers holds the press that attaches a controller until the controller has
// connected.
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

// How the page shown arrived: the browser's navigation type ("navigate", "reload",
// "back_forward") until the first Turbo visit, then that visit's action ("advance", "replace",
// "restore"). A helper that starts after the page arrived reads it here.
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

// An attribute set on root brings only what root itself matches: deep is false.
function find(root, deep = true) {
  const has = (selector) => root.matches(selector) || (deep && root.querySelector(selector))
  if (!pendingSelector || !has(pendingSelector)) return
  for (const feature of pending) {
    if (has(feature.selector)) load(feature)
  }
}

// A module that fails to load (the network dropped) is tried again when its markup next arrives;
// what it held goes on to the page as it would have without it. One the page cancelled as it left
// isn't reported: WebKit and Firefox reject the import ("Importing a module script failed.") as the
// next page starts loading, after beforeunload and before pagehide. beforeunload is listened to
// only while a module loads, since a listener for it can keep a page out of the back-forward
// cache. A page that stays after all (a download, or a leave the person refused) is in use again
// at its next press or key.
function load(feature) {
  pending.delete(feature)
  pendingSelector = selectorOf(pending)
  if (pending.size) observer.observe(document.documentElement, observed())
  else observer.disconnect()
  for (const type of feature.hold ?? []) hold(type, 1)
  if (!loading.size) addEventListener("beforeunload", leave)
  // The host's half of the module, if it has one, is in place before the module starts.
  const imported = (
    feature.load ??
    loaders.get(idOf(feature.module)) ??
    (() => import(feature.module))
  )()
  const loaded = Promise.all([imported, host.adapter(feature.module)])
    .then(([module]) => module?.[feature.start]?.())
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

// --- Held events --------------------------------------------------------------------------------

// "request" is the host's request event (host.requestEvent), when the host has one.
const eventOf = (type) => (type === "request" ? host.requestEvent : type)

function hold(type, change) {
  // A held input must keep its composition boundaries. Otherwise the
  // helper can start with an unfinished edit whose commit already went by.
  if (type === "input") {
    hold("compositionstart", change)
    hold("compositionend", change)
  }
  type = eventOf(type)
  if (!type) return
  const count = (holding.get(type) ?? 0) + change
  holding.set(type, count)
  if (count === 1 && change > 0) addEventListener(type, intercept, { capture: true })
  if (count === 0) removeEventListener(type, intercept, { capture: true })
}

// Before any other listener: the window's capture phase. Held until every feature that claims it
// has started.
function intercept(event) {
  if (replaying || (event.type === "keydown" && composing(event))) return
  const type = event.type.startsWith("composition") ? "input" : event.type
  const features = [...loading.keys(), ...waiting.keys()].filter(
    (feature) =>
      feature.hold?.some((held) => eventOf(held) === type) &&
      (feature.claims ? feature.claims(event) : claims(feature, event)),
  )
  if (!features.length) return
  event.stopImmediatePropagation()
  event.preventDefault()
  held.push({ features: new Set(features), event })
}

function claims(feature, event) {
  const target = event.target
  if (feature.ordinaryLink) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return false
    return target.closest?.(feature.selector)?.origin === location.origin
  }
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
      // A paused request goes on unless a listener paused it again; Turbo aborts one whose frame
      // has left the page.
      if (event.type === host.requestEvent && !prevented) event.detail.resume()
    }
  } finally {
    replaying = false
  }
}
