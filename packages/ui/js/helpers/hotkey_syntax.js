// The syntax of data-lc-hotkey, which is @github/hotkey's: "," separates alternatives, a space the
// keys of a sequence ("g d") and "+" a key from its modifiers ("Mod+k"). Mod is Meta (⌘) on Apple
// platforms and Control elsewhere; Plus and Space name those two keys. Each alternative becomes a
// list of combos, and a combo is a string in one spelling, "Control+Alt+Meta+Shift+key", so a
// declared hotkey and a pressed key compare as strings. A letter is lowercase unless Shift is
// held; Shift is dropped before any other single character, which Shift may be needed to type: "?"
// is "?" on every layout. The module reads no DOM, so node runs its tests.
export const APPLE = /mac|iphone|ipad|ipod/i.test(
  globalThis.navigator?.userAgentData?.platform ||
    globalThis.navigator?.platform ||
    globalThis.navigator?.userAgent ||
    "",
)

const MODIFIERS = ["Control", "Alt", "Meta", "Shift"]
const MODIFIER_NAMES = {
  control: "Control",
  ctrl: "Control",
  alt: "Alt",
  option: "Alt",
  meta: "Meta",
  cmd: "Meta",
  command: "Meta",
  shift: "Shift",
}
const KEY_NAMES = {
  " ": "Space",
  space: "Space",
  plus: "+",
  esc: "Escape",
  escape: "Escape",
  enter: "Enter",
  return: "Enter",
  tab: "Tab",
  backspace: "Backspace",
  delete: "Delete",
  home: "Home",
  end: "End",
  pageup: "PageUp",
  pagedown: "PageDown",
  arrowup: "ArrowUp",
  arrowdown: "ArrowDown",
  arrowleft: "ArrowLeft",
  arrowright: "ArrowRight",
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
}
const HAS_CASE = (key) => key.toLowerCase() !== key.toUpperCase()

// One combo in the shared spelling, from the modifiers held and the key.
function spell(held, key) {
  let name = KEY_NAMES[key.toLowerCase()] ?? key
  const shift = held.has("Shift") && (name.length > 1 || HAS_CASE(name))
  if (name.length === 1 && HAS_CASE(name)) name = shift ? name.toUpperCase() : name.toLowerCase()
  if (/^f\d{1,2}$/i.test(name)) name = name.toUpperCase()
  const modifiers = MODIFIERS.filter((modifier) => held.has(modifier) && modifier !== "Shift")
  return [...modifiers, ...(shift ? ["Shift"] : []), name].join("+")
}

// A combo's modifiers and key, the key being "+" itself in "+" and "Control++".
function split(combo) {
  if (combo === "+") return { modifiers: [], key: "+" }
  if (combo.endsWith("++")) return { modifiers: combo.slice(0, -2).split("+"), key: "+" }
  const modifiers = combo.split("+")
  return { modifiers, key: modifiers.pop() }
}

// "Mod+k" → "Meta+k" on a Mac, "Control+k" elsewhere.
export function parseCombo(text, { apple = APPLE } = {}) {
  const { modifiers, key } = split(text)
  if (!key) return null
  const held = new Set(
    modifiers.map((part) =>
      part.toLowerCase() === "mod"
        ? apple
          ? "Meta"
          : "Control"
        : MODIFIER_NAMES[part.toLowerCase()],
    ),
  )
  if (held.has(undefined)) return null
  return spell(held, key)
}

// The alternatives a hotkey names, each a sequence of combos: "g d, Mod+k" → [["g", "d"], ["Meta+k"]].
// A comma right after "+" or a space, or before nothing, is the comma key: "a,," is a or ",".
export function parseHotkey(text, options = {}) {
  const alternatives = []
  let current = ""
  for (const char of text ?? "") {
    if (char === "," && current.trim() && !/[+\s]$/.test(current)) {
      alternatives.push(current)
      current = ""
    } else {
      current += char
    }
  }
  alternatives.push(current)
  return alternatives
    .map((alternative) => alternative.trim())
    .filter(Boolean)
    .map((alternative) => alternative.split(/\s+/).map((combo) => parseCombo(combo, options)))
    .filter((sequence) => sequence.every(Boolean))
}

// The combo a keydown spells, or null for a modifier pressed alone. Option on a Mac types another
// character ("å" for Option+A), so there the key comes from the physical key's code.
export function comboFromEvent(event, { apple = APPLE } = {}) {
  if (MODIFIERS.includes(event.key) || event.key === "OS" || !event.key) return null
  let key = event.key
  const physical = /^(?:Key([A-Z])|Digit(\d))$/.exec(event.code ?? "")
  if (event.altKey && apple && physical) key = (physical[1] ?? physical[2]).toLowerCase()
  const held = new Set(
    [
      event.ctrlKey && "Control",
      event.altKey && "Alt",
      event.metaKey && "Meta",
      event.shiftKey && "Shift",
    ].filter(Boolean),
  )
  return spell(held, key)
}

// Whether the combos typed so far are one of the sequences ("exact"), the start of one ("prefix"),
// or neither (null).
export function matchSequence(sequences, typed) {
  let prefix = false
  for (const sequence of sequences) {
    if (sequence.length < typed.length) continue
    if (!typed.every((combo, index) => combo === sequence[index])) continue
    if (sequence.length === typed.length) return "exact"
    prefix = true
  }
  return prefix ? "prefix" : null
}

// aria-keyshortcuts for the alternatives that are one combo: "Meta+K", "Shift+?" is "?". ARIA has
// no way to say a sequence, so "g d" adds nothing; the ? dialog lists it.
export function ariaKeyshortcuts(sequences) {
  return sequences
    .filter((sequence) => sequence.length === 1)
    .map(([combo]) => {
      const { modifiers, key } = split(combo)
      const name = key === "+" ? "Plus" : key.length === 1 ? key.toUpperCase() : key
      return [...modifiers, name].join("+")
    })
    .join(" ")
}

const SYMBOLS = { Control: "⌃", Alt: "⌥", Meta: "⌘", Shift: "⇧" }
const WORDS = { Control: "Ctrl", Alt: "Alt", Meta: "Meta", Shift: "Shift" }
const KEY_LABELS = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  Escape: "Esc",
}

// The keys of a combo as a person reads them on their platform: "Meta+k" → ["⌘", "K"].
export function comboLabels(combo, { apple = APPLE } = {}) {
  const { modifiers, key } = split(combo)
  const names = modifiers.map((modifier) => (apple ? SYMBOLS : WORDS)[modifier] ?? modifier)
  return [...names, KEY_LABELS[key] ?? (key.length === 1 ? key.toUpperCase() : key)]
}
