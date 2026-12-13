/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import type { LcSpinnerProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { rootAttrs } from "../root.ts"
import { parse } from "../spec.ts"

/** A spinning ring: with a label it is a status, without one decoration. */
export function LcSpinner(props: LcSpinnerProps): Html {
  const [options, rest] = parse("spinner", "LcSpinner", props)
  const { label } = options
  const defaults = { role: label ? "status" : null, aria: { hidden: label ? null : true } }
  return (
    <span {...rootAttrs("spinner", options, rest, defaults)}>
      {label ? <span class="lc-sr-only">{label}</span> : null}
    </span>
  )
}
