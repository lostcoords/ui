/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes } from "../attributes.ts"
import type { LcKbdProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { t } from "../translate.ts"

// A key whose name differs by platform: elsewhere, on Apple platforms, and the name a screen reader says for the Apple symbol.
const PLATFORM_KEYS: Record<string, [string, string, string]> = {
  mod: ["Ctrl", "⌘", "command"],
  ctrl: ["Ctrl", "⌃", "control"],
  alt: ["Alt", "⌥", "option"],
  option: ["Alt", "⌥", "option"],
  shift: ["Shift", "⇧", "shift"],
  meta: ["Meta", "⌘", "command"],
}
// A key drawn as a symbol on every platform, and the name a screen reader says for it.
const SYMBOL_KEYS: Record<string, [string, string]> = {
  up: ["↑", "up"],
  down: ["↓", "down"],
  left: ["←", "left"],
  right: ["→", "right"],
}
const NAMED_KEYS: Record<string, string> = {
  esc: "Esc",
  escape: "Esc",
  enter: "Enter",
  return: "Enter",
  tab: "Tab",
  space: "Space",
  backspace: "Backspace",
  delete: "Delete",
  home: "Home",
  end: "End",
  pageup: "Page Up",
  pagedown: "Page Down",
}

/** A symbol a screen reader may skip or misread says its name instead. */
const symbol = (glyph: string, name: string) => [
  <span aria-hidden="true">{glyph}</span>,
  <span class="lc-sr-only">{name}</span>,
]

function key(given: string): Html {
  const name = given.toLowerCase()
  const platform = PLATFORM_KEYS[name]
  const symbolic = SYMBOL_KEYS[name]
  const content = platform
    ? [
        <span data-slot="kbd-other">{platform[0]}</span>,
        <span data-slot="kbd-apple">
          {symbol(platform[1], t(`lostcoords.ui.kbd.${platform[2]}`))}
        </span>,
      ]
    : symbolic
      ? symbol(symbolic[0], t(`lostcoords.ui.kbd.${symbolic[1]}`))
      : (NAMED_KEYS[name] ?? (given.length === 1 ? given.toUpperCase() : given))
  return <kbd data-slot="kbd-key">{content}</kbd>
}

/** A key or a key combination, each key a keycap inside one <kbd>. */
export function LcKbd(props: LcKbdProps): Html {
  const { keys, ...given } = props
  const [, rest] = parse("kbd", "LcKbd", given)
  lcLabel(keys, "LcKbd keys")
  const caps = String(keys)
    .split(/\+(?!$)/)
    .map((cap) => key(cap.trim()))
  return <kbd {...attributes({ class: "lc-kbd", data: { slot: "kbd" } }, rest)}>{caps}</kbd>
}
