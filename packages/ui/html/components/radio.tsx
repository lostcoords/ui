/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import type { RadioProps } from "../generated/types.ts"
import type { Child, Html } from "../jsx.ts"
import { parse } from "../spec.ts"
import { choice } from "./choice.tsx"

/** A native radio in its label. */
export function lcRadio(props: RadioProps, content?: Child): Html {
  const { label, ...given } = props as RadioProps & { label?: Child }
  const [o, rest] = parse("radio", "lc_radio", given)
  const input = {
    type: "radio",
    name: o.name,
    value: o.value,
    checked: o.checked,
    class: "lc-radio",
  }
  return choice(
    "radio",
    label as Child,
    input,
    rest,
    o.input_attributes,
    { hint: o.hint, error: o.error, variant: o.variant },
    content,
  )
}
