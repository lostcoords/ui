/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import type { LcRadioProps } from "../generated/types.ts"
import type { Html } from "../jsx.ts"
import { parse } from "../spec.ts"
import { choice } from "./choice.tsx"

/** A native radio in its label. */
export function LcRadio({ children, label, ...props }: LcRadioProps): Html {
  const [o, rest] = parse("radio", "LcRadio", props)
  const input = {
    type: "radio",
    name: o.name,
    value: o.value,
    checked: o.checked,
    class: "lc-radio",
  }
  return choice(
    "radio",
    label,
    input,
    rest,
    o.inputAttributes,
    { hint: o.hint, error: o.error, variant: o.variant, icon: o.icon },
    children,
  )
}
