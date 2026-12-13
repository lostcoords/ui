/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { lcClass } from "../attributes.ts"
import type { CheckboxProps } from "../generated/types.ts"
import type { Child, Html } from "../jsx.ts"
import { parse } from "../spec.ts"
import { choice } from "./choice.tsx"

/** A native checkbox in its label. A null label is for a row selector the row labels. */
export function lcCheckbox(props: CheckboxProps, content?: Child): Html {
  const { label, ...given } = props as CheckboxProps & { label?: Child }
  const [o, rest] = parse("checkbox", "lc_checkbox", given)
  const input = {
    type: "checkbox",
    name: o.name,
    value: o.value,
    checked: o.checked,
    class: lcClass("lc-checkbox", o.shape === "square" ? null : o.shape),
  }
  return choice(
    "checkbox",
    label as Child,
    input,
    rest,
    o.input_attributes,
    { hint: o.hint, error: o.error, variant: o.variant, unchecked_value: o.unchecked_value },
    content,
  )
}
