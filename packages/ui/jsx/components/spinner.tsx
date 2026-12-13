/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, lcClass } from "../attributes.ts"
import type { LcSpinnerProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** A spinning ring: with a label it is a status, without one decoration. */
export function LcSpinner(props: LcSpinnerProps): Html {
  const [{ size, label }, rest] = parse("spinner", "LcSpinner", props)
  const defaults = {
    class: lcClass("lc-spinner", size === "md" ? null : size),
    role: label ? "status" : null,
    aria: { hidden: label ? null : true },
    data: { slot: "spinner" },
  }
  return (
    <span {...attributes(defaults, rest)}>
      {label ? <span class="lc-sr-only">{label}</span> : null}
    </span>
  )
}
