/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import type { Attrs } from "../attributes.ts"
import type { LcAvatarBadgeProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { rootAttrs } from "../root.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { LcIcon } from "./icon.tsx"

/** A round badge on an avatar's bottom corner. */
export function LcAvatarBadge({ icon: name, ...given }: LcAvatarBadgeProps): Html {
  const [options, rest] = parse("avatar_badge", "LcAvatarBadge", given)
  const { label, as, size: given_size } = options
  const control = as !== "span"
  const size = given_size ?? (control ? "md" : "sm")
  if (control && size !== "md")
    throw new TypeError(`LcAvatarBadge: a ${as} badge is a 44px control; use size="md"`)
  if (control) lcLabel(label, "label")
  if (as === "label" && !rest.for) throw new TypeError('LcAvatarBadge as="label" needs for')
  const glyph = <LcIcon name={name} variant={size === "sm" ? "mini" : "outline"} />
  const root = (more: Attrs) => rootAttrs("avatar_badge", { ...options, size, control }, rest, more)
  if (as === "button")
    return <button {...root({ type: "button", aria: { label } })}>{glyph}</button>
  if (as === "label")
    return (
      <label {...root({ title: label })}>
        {glyph}
        <span class="lc-sr-only">{label}</span>
      </label>
    )
  return (
    <span {...root({ aria: label ? { label } : { hidden: true }, role: label ? "img" : null })}>
      {glyph}
    </span>
  )
}
