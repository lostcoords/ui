/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import type { Attrs } from "../attributes.ts"
import type { TooltipProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { tooltipSpan } from "./icon_button.tsx"

/** A short hint that shows on hover and keyboard focus; Escape hides it. The block renders the trigger and gets the attributes that wire it to the tip. */
export function lcTooltip(props: TooltipProps, content?: Child | ((wiring: Attrs) => Child)): Html {
  const { text, ...given } = props as TooltipProps & { text: string }
  const [{ describes, id, side }, rest] = parse("tooltip", "lc_tooltip", given)
  return tooltipSpan(text, Boolean(describes), id ?? null, side, rest, (wiring) =>
    typeof content === "function" ? content(wiring) : content,
  )
}
