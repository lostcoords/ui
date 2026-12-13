/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import icons from "../../icons/icons.json" with { type: "json" }
import { flat, merge } from "../attributes.ts"
import type { LcIconProps } from "../generated/types.ts"
import { type Html, h, raw } from "../jsx.ts"
import { parse } from "../spec.ts"

/** A vendored Heroicon, in every set. */
export type IconName = keyof typeof icons.icons.outline

type Glyph = { attributes: Record<string, string>; body: string }
const catalog = icons.icons as unknown as Record<string, Record<string, Glyph>>
const own: Record<string, Glyph> = {}

/**
 * The app's own icons, as Rails finds them in app/assets/icons: name to the text of a single-<svg> file (import each
 * with `with { type: "text" }`). An icon of the app's wins over a Heroicon of the same name, and variant has no say in
 * it. The file's attributes and drawing are kept (no fill draws in the text colour); its title, role, class, id, size
 * and style are dropped (Icons.parse).
 */
export function registerIcons(files: Record<string, string>): void {
  for (const [name, source] of Object.entries(files)) {
    const match = /<svg\b([^>]*)>([\s\S]*)<\/svg>\s*$/.exec(source)
    if (!match) throw new TypeError(`The icon ${JSON.stringify(name)} is not an SVG file`)
    const attributes: Record<string, string> = {}
    for (const [, key, value] of (match[1] as string).matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g))
      if (!["role", "class", "id", "width", "height", "style", "xmlns"].includes(key as string))
        attributes[key as string] = value as string
    attributes.fill ??= "currentColor"
    attributes.xmlns = "http://www.w3.org/2000/svg"
    own[name] = { attributes, body: (match[2] as string).replace(/<title>[\s\S]*?<\/title>/g, "") }
  }
}

/** An icon's svg attributes and body: the app's own (registerIcons), else a Heroicon; an unknown name raises (Icons.fetch). */
export function glyphOf(name: string, variant = "outline"): Glyph {
  const glyph = own[name] ?? catalog[variant]?.[name]
  if (!glyph)
    throw new TypeError(
      `Unknown icon ${JSON.stringify(name)} with variant ${JSON.stringify(variant)}: not a Heroicon, and not registered with registerIcons`,
    )
  return glyph
}

/** A Heroicon, or an icon of the app's own. */
export function LcIcon(props: LcIconProps): Html {
  const { name, ...given } = props
  const [{ variant, label }, rest] = parse("icon", "LcIcon", given)
  const glyph = glyphOf(name, variant)
  const naming = label ? { role: "img", aria: { label, hidden: null } } : {}
  return (
    <svg {...flat(merge({ ...glyph.attributes, class: "lc-icon" }, rest, naming))}>
      {raw(glyph.body)}
    </svg>
  )
}
