/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import type { LcAvatarStackProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { pieceAttrs, rootAttrs } from "../root.ts"
import { parse } from "../spec.ts"
import { lcSize } from "../support.tsx"

/** Overlapping avatars, pinned to one size. */
export function LcAvatarStack({ children, ...props }: LcAvatarStackProps): Html {
  const [options, rest] = parse("avatar_stack", "LcAvatarStack", props)
  const [size, style] = lcSize("--lc-avatar-size", options.size)
  const root = rootAttrs("avatar_stack", { ...options, size }, rest, {
    style,
    aria: { label: options.label },
  })
  if (!root.role && root["aria-label"]) root.role = "group"
  return (
    <span {...root}>
      <span {...pieceAttrs("avatar_stack", "row", options, null)}>{children}</span>
    </span>
  )
}
