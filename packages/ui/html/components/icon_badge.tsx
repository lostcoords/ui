/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass } from "../attributes.ts"
import type { IconBadgeProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcSize, present } from "../support.tsx"
import { lcIcon as renderIcon } from "./icon.tsx"

/** A tile around an icon or an emoji. */
export function lcIconBadge(props: IconBadgeProps = {}, content?: Child): Html {
  const [{ icon, size: given, shape, variant, tone }, rest] = parse(
    "icon_badge",
    "lc_icon_badge",
    props,
  )
  if ([icon, present(content) ? content : null].filter((value) => value != null).length > 1)
    throw new TypeError("Pass icon:, content or a block, not more than one")
  const [size, style] = lcSize("--lc-icon-badge-size", given)
  const defaults = {
    class: lcClass(
      "lc-icon-badge",
      size,
      shape === "square" ? null : shape,
      variant === "default" ? null : variant,
      tone,
    ),
    style,
    data: { slot: "icon-badge" },
  }
  return <span {...attributes(defaults, rest)}>{icon ? renderIcon({ name: icon }) : content}</span>
}
