/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import type { LcTooltipProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { tooltipSpan } from "./icon_button.tsx"

/** A short hint that shows on hover and keyboard focus; Escape hides it. The children render the trigger and get the attributes that wire it to the tip. */
export function LcTooltip({ children, text, ...props }: LcTooltipProps): Html {
  const [{ describes, id, side }, rest] = parse("tooltip", "LcTooltip", props)
  return tooltipSpan(text as string, Boolean(describes), id ?? null, side, rest, (wiring) =>
    typeof children === "function" ? children(wiring) : children,
  )
}
