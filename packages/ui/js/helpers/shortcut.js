import { APPLE } from "lostcoords/ui/helpers/platform"

// A page-wide shortcut as lc_search takes it: modifiers and one key, "mod+k", mod being ⌘ on Apple
// platforms and Ctrl elsewhere. Each modifier's key event flag, the hint a person reads and the
// aria-keyshortcuts name.
const MODIFIERS = {
  ctrl: { flag: "ctrlKey", hint: APPLE ? "⌃" : "Ctrl", aria: "Control" },
  alt: { flag: "altKey", hint: APPLE ? "⌥" : "Alt", aria: "Alt" },
  shift: { flag: "shiftKey", hint: APPLE ? "⇧" : "Shift", aria: "Shift" },
  meta: { flag: "metaKey", hint: APPLE ? "⌘" : "Meta", aria: "Meta" },
}

// "mod+k" → { key: "k", modifiers: ["meta"], aria: "Meta+K", hint: "⌘ K" } on a Mac.
export function parseShortcut(text) {
  const parts = text.toLowerCase().split("+")
  const key = parts.pop()
  const named = parts.map((part) => (part === "mod" ? (APPLE ? "meta" : "ctrl") : part))
  const modifiers = Object.keys(MODIFIERS).filter((name) => named.includes(name))
  const spell = (field) => modifiers.map((modifier) => MODIFIERS[modifier][field])
  const name = key.toUpperCase()
  return {
    key,
    modifiers,
    aria: [...spell("aria"), name].join("+"),
    hint: [...spell("hint"), name].join(" "),
  }
}

// Whether a keydown is the shortcut: its key, with its modifiers and no others.
export function isShortcut(event, { key, modifiers }) {
  return (
    event.key?.toLowerCase() === key &&
    Object.entries(MODIFIERS).every(([name, { flag }]) => event[flag] === modifiers.includes(name))
  )
}
