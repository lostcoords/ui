/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, flat, lcClass, merge } from "../attributes.ts"
import type { AvatarStackProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcSize } from "../support.tsx"

/** Overlapping avatars, pinned to one size. */
export function lcAvatarStack(props: AvatarStackProps = {}, content?: Child): Html {
  const [{ size: given, overlap, label, row_attributes: row }, rest] = parse(
    "avatar_stack",
    "lc_avatar_stack",
    props,
  )
  const [size, style] = lcSize("--lc-avatar-size", given)
  const defaults = {
    class: lcClass(
      "lc-avatar-stack",
      size === "md" ? null : size,
      overlap === "sm" ? "overlap-sm" : null,
    ),
    style,
    data: { slot: "avatar-stack" },
  }
  const merged = merge({ ...defaults, aria: { label } }, rest)
  const aria = merged.aria as Record<string, unknown> | undefined
  if (!merged.role && aria?.label) merged.role = "group"
  return (
    <span {...flat(merged)}>
      <span {...attributes({ data: { slot: "avatar-stack-row" } }, row)}>{content}</span>
    </span>
  )
}
