/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { LcAvatarBadgeProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { LcIcon } from "./icon.tsx"

/** A round badge on an avatar's bottom corner. */
export function LcAvatarBadge({ icon: name, ...given }: LcAvatarBadgeProps): Html {
  const [{ label, as, size: given_size }, rest] = parse("avatar_badge", "LcAvatarBadge", given)
  const control = as !== "span"
  const size = given_size ?? (control ? "md" : "sm")
  if (control && size !== "md")
    throw new TypeError(`LcAvatarBadge: a ${as} badge is a 44px control; use size="md"`)
  if (control) lcLabel(label, "label")
  if (as === "label" && !rest.for) throw new TypeError('LcAvatarBadge as="label" needs for')
  const glyph = <LcIcon name={name} variant={size === "sm" ? "mini" : "outline"} />
  const defaults = {
    class: lcClass("lc-avatar-badge", size, control ? "control" : null),
    data: { slot: "avatar-badge" },
  }
  if (as === "button")
    return (
      <button {...attributes({ ...defaults, type: "button", aria: { label } }, rest)}>
        {glyph}
      </button>
    )
  if (as === "label")
    return (
      <label {...attributes({ ...defaults, title: label }, rest)}>
        {glyph}
        <span class="lc-sr-only">{label}</span>
      </label>
    )
  return (
    <span
      {...attributes(
        { ...defaults, aria: label ? { label } : { hidden: true }, role: label ? "img" : null },
        rest,
      )}
    >
      {glyph}
    </span>
  )
}
