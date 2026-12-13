/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { lcClass } from "../attributes.ts"
import type { LcCheckboxProps } from "../generated/types.ts"
import type { Html } from "../jsx.ts"
import { parse } from "../spec.ts"
import { choice } from "./choice.tsx"

/** A native checkbox in its label. A null label is for a row selector the row labels. */
export function LcCheckbox({ children, label, ...props }: LcCheckboxProps): Html {
  const [o, rest] = parse("checkbox", "LcCheckbox", props)
  const input = {
    type: "checkbox",
    name: o.name,
    value: o.value,
    checked: o.checked,
    class: lcClass("lc-checkbox", o.shape === "square" ? null : o.shape),
  }
  return choice(
    "checkbox",
    label,
    input,
    rest,
    o.inputAttributes,
    {
      hint: o.hint,
      error: o.error,
      variant: o.variant,
      icon: o.icon,
      uncheckedValue: o.uncheckedValue,
    },
    children,
  )
}
