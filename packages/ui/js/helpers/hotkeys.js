import { composing } from "lostcoords/ui/helpers/composing"
import { isDialogOpen, openDialog } from "lostcoords/ui/helpers/dialog"
import { isDisabled } from "lostcoords/ui/helpers/disabled"
import { topModalElement } from "lostcoords/ui/helpers/dismiss_stack"
import {
  ariaKeyshortcuts,
  comboFromEvent,
  comboLabels,
  matchSequence,
  parseHotkey,
} from "lostcoords/ui/helpers/hotkey_syntax"
import { isTextEntry } from "lostcoords/ui/helpers/roving_focus"

const HOTKEY = "[data-lc-hotkey]"
const LISTED = "[data-lc-hotkey], [aria-keyshortcuts]"
const DIALOG_ID = "lc-hotkeys"
// How long a sequence waits for its next key, as @github/hotkey does.
const SEQUENCE_TIMEOUT = 1500

let typed = []
let typedAt = 0
let delegated = false

// What a hotkey can press now: shown, enabled, not inert, and inside the top modal dialog while
// one is open, since the page behind it is out of reach.
function available(element, scope) {
  if (scope && !scope.contains(element)) return false
  if (isDisabled(element) || element.closest("[inert]")) return false
  return element.checkVisibility ? element.checkVisibility() : element.getClientRects().length > 0
}

// The first hotkey the keys typed so far complete, and whether they start a longer one. Keys typed
// in a field reach only the hotkeys that allow it. Only a match is checked for being available, so
// a key that matches nothing reads no style.
function find(scope, sequence, typing) {
  let prefix = false
  for (const element of (scope ?? document).querySelectorAll(HOTKEY)) {
    if (typing && !element.hasAttribute("data-lc-hotkey-fields")) continue
    const match = matchSequence(parseHotkey(element.getAttribute("data-lc-hotkey")), sequence)
    if (!match || (match === "prefix" && prefix) || !available(element, scope)) continue
    if (match === "exact") return { element, prefix }
    prefix = true
  }
  return { element: null, prefix }
}

// A field takes focus, anything else a click; lc-hotkey:fire comes first and can cancel either.
function fire(element, sequence) {
  const event = new CustomEvent("lc-hotkey:fire", {
    bubbles: true,
    cancelable: true,
    detail: { hotkey: sequence.join(" ") },
  })
  if (!element.dispatchEvent(event)) return
  if (isTextEntry(element)) focusField(element)
  else element.click()
}

// A dialog playing its exit where the browser can't (Safari, Firefox) is still modal until it
// closes, and the page behind it is inert: a field can't take focus yet. It takes it once the
// dialog has closed, a few hundred milliseconds on, without cutting the exit short.
function focusField(field) {
  const leaving = document.querySelector("dialog:modal[data-closing]")
  if (!leaving || leaving.contains(field)) return field.focus()

  leaving.addEventListener("close", () => field.focus(), { once: true })
}

function pressed(event) {
  if (event.defaultPrevented || composing(event) || event.repeat) return
  const combo = comboFromEvent(event)
  if (!combo) return
  if (event.timeStamp - typedAt > SEQUENCE_TIMEOUT) typed = []
  typedAt = event.timeStamp

  const typing = isTextEntry(event.target)
  const scope = topModalElement()
  let sequence = [...typed, combo]
  let found = find(scope, sequence, typing)
  // A key that breaks a sequence can start another, or be a hotkey of its own.
  if (!found.element && !found.prefix && typed.length > 0) {
    sequence = [combo]
    found = find(scope, sequence, typing)
  }
  typed = found.prefix && !found.element ? sequence : []
  if (found.element) {
    event.preventDefault()
    fire(found.element, sequence)
  } else if (!found.prefix && combo === "?" && !typing && showHotkeys({ unlessEmpty: true })) {
    event.preventDefault()
  }
}

// aria-keyshortcuts says a hotkey to assistive technology, in the reader's platform's keys. A
// refresh's morph drops it with the rest of what the server didn't render, so the observer puts it
// back whenever a hotkey arrives, changes or loses it.
function label(element) {
  if (!element.hasAttribute("data-lc-hotkey")) return
  const value = ariaKeyshortcuts(parseHotkey(element.getAttribute("data-lc-hotkey")))
  if (value && element.getAttribute("aria-keyshortcuts") !== value)
    element.setAttribute("aria-keyshortcuts", value)
}

function labelWithin(root) {
  if (root.matches(HOTKEY)) label(root)
  for (const element of root.querySelectorAll(HOTKEY)) label(element)
}

function relabel(records) {
  for (const record of records) {
    if (record.type === "attributes") label(record.target)
    else for (const node of record.addedNodes) if (node instanceof Element) labelWithin(node)
  }
}

// One keydown listener on the document serves every data-lc-hotkey on the page. Keys typed in a
// text field or an editable element are the field's, unless the hotkey has data-lc-hotkey-fields.
export function delegateHotkeys() {
  if (delegated) return
  delegated = true
  document.addEventListener("keydown", pressed)
  document.addEventListener("click", clicked, true)
  labelWithin(document.documentElement)
  new MutationObserver(relabel).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-lc-hotkey", "aria-keyshortcuts"],
  })
}

// The text a screen reader reads, without what is aria-hidden, such as a shortcut hint.
function spokenText(element) {
  const walker = document.createTreeWalker(
    element,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    {
      acceptNode: (node) =>
        node.nodeType === Node.ELEMENT_NODE && node.getAttribute("aria-hidden") === "true"
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT,
    },
  )
  let text = ""
  while (walker.nextNode())
    if (walker.currentNode.nodeType === Node.TEXT_NODE) text += walker.currentNode.data
  return text
}

function accessibleName(element) {
  const labelledBy = element
    .getAttribute("aria-labelledby")
    ?.split(/\s+/)
    .map((id) => document.getElementById(id)?.textContent)
    .join(" ")
  const name =
    labelledBy ||
    element.getAttribute("aria-label") ||
    [...(element.labels ?? [])].map((label) => label.textContent).join(" ") ||
    spokenText(element).trim() ||
    element.getAttribute("title") ||
    ""
  return name.replace(/\s+/g, " ").trim()
}

// Every shortcut a person can use now, by its group: each data-lc-hotkey, and each control with an
// aria-keyshortcuts of its own, such as lc_search's trigger.
function shortcutGroups(scope, dialog) {
  const groups = new Map()
  for (const element of (scope ?? document).querySelectorAll(LISTED)) {
    if (dialog.contains(element) || !available(element, scope)) continue
    const declared = element.getAttribute("data-lc-hotkey")
    const sequences = declared
      ? parseHotkey(declared)
      : element
          .getAttribute("aria-keyshortcuts")
          .split(/\s+/)
          .filter(Boolean)
          .flatMap((combo) => parseHotkey(combo))
    const name = accessibleName(element)
    if (sequences.length === 0 || !name) continue
    const group =
      element.closest("[data-lc-hotkey-group]")?.getAttribute("data-lc-hotkey-group") ?? ""
    const rows = groups.get(group) ?? new Map()
    groups.set(group, rows)
    rows.set(`${name}\n${JSON.stringify(sequences)}`, { name, sequences })
  }
  // The shortcuts without a group come first.
  return [...groups].sort(([a], [b]) => (a === "" ? -1 : b === "" ? 1 : 0))
}

function element(tag, slot, text) {
  const node = document.createElement(tag)
  if (slot) node.setAttribute("data-slot", slot)
  if (text) node.textContent = text
  return node
}

function keysFor(sequences, words) {
  const keys = element("dd", "hotkeys-dialog-keys")
  sequences.forEach((sequence, alternative) => {
    if (alternative > 0) keys.append(element("span", "hotkeys-dialog-or", words.or))
    sequence.forEach((combo, step) => {
      if (step > 0) {
        const then = element("span", null, ` ${words.next} `)
        then.className = "lc-sr-only"
        keys.append(then)
      }
      const kbd = element("kbd", "hotkeys-dialog-combo")
      for (const name of comboLabels(combo)) kbd.append(element("kbd", "hotkeys-dialog-key", name))
      keys.append(kbd)
    })
  })
  return keys
}

function fill(dialog, groups) {
  const words = { next: dialog.dataset.lcHotkeysThen, or: dialog.dataset.lcHotkeysOr }
  const sections = groups.map(([title, rows]) => {
    const section = element("section", "hotkeys-dialog-group")
    if (title) section.append(element("h3", "hotkeys-dialog-group-title", title))
    const list = element("dl", "hotkeys-dialog-list")
    for (const { name, sequences } of rows.values()) {
      const row = element("div", "hotkeys-dialog-row")
      row.append(element("dt", "hotkeys-dialog-name", name), keysFor(sequences, words))
      list.append(row)
    }
    section.append(list)
    return section
  })
  dialog.querySelector("[data-slot=hotkeys-dialog-groups]").replaceChildren(...sections)
}

// Opens lc_hotkeys_dialog, listing the shortcuts a person can use now, grouped by the
// data-lc-hotkey-group of each or of an element around it. ? opens it while there are shortcuts.
// Returns whether it opened.
export function showHotkeys({ unlessEmpty = false } = {}) {
  const dialog = document.getElementById(DIALOG_ID)
  if (!dialog || isDialogOpen(dialog)) return false
  const groups = shortcutGroups(topModalElement(), dialog)
  if (unlessEmpty && groups.length === 0) return false

  fill(dialog, groups)
  openDialog(dialog)
  return true
}

// A button with data-lc-dialog-open="lc-hotkeys" opens the dialog as it opens any other
// (helpers/dialog_openers); this fills it first with what can be pressed behind it, in the capture
// phase, so before the document's click listeners whichever of them started first. A press before
// this module has started waits for it (helpers/features).
function clicked(event) {
  if (event.defaultPrevented) return
  const opener = event.target.closest?.(`[data-lc-dialog-open="${DIALOG_ID}"]`)
  const dialog = document.getElementById(DIALOG_ID)
  if (!opener || !dialog || isDialogOpen(dialog) || isDisabled(opener)) return
  fill(dialog, shortcutGroups(topModalElement(), dialog))
}
