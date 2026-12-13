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

/** A Heroicon's svg attributes and body, or nothing for a name the catalog lacks (Icons.fetch). */
export function glyphOf(name: string, variant = "outline"): Glyph {
  const glyph = catalog[variant]?.[name]
  if (!glyph)
    throw new TypeError(
      `Unknown Heroicon ${JSON.stringify(name)} with variant ${JSON.stringify(variant)}`,
    )
  return glyph
}

/** A Heroicon. */
export function LcIcon(props: LcIconProps): Html {
  const { name, ...given } = props
  const [{ variant, label }, rest] = parse("icon", "LcIcon", given)
  const glyph = catalog[variant]?.[name]
  if (!glyph)
    throw new TypeError(
      `Unknown Heroicon ${JSON.stringify(name)} with variant ${JSON.stringify(variant)}`,
    )
  const naming = label ? { role: "img", aria: { label, hidden: null } } : {}
  return (
    <svg {...flat(merge({ ...glyph.attributes, class: "lc-icon" }, rest, naming))}>
      {raw(glyph.body)}
    </svg>
  )
}
