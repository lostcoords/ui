/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import type { SwitchProps } from "../generated/types.ts"
import { type Child, type Html, raw, render } from "../jsx.ts"
import { parse } from "../spec.ts"
import { bareSwitch, choice } from "./choice.tsx"

/** A checkbox drawn as a switch. bare: is the input alone, for a row that is the label. */
export function switchControl(props: SwitchProps): Html {
  const { label, ...given } = props as SwitchProps & { label?: Child }
  const [o, rest] = parse("switch", "lc_switch", given)
  const input = {
    type: "checkbox",
    role: "switch",
    name: o.name,
    value: o.value,
    checked: o.checked,
    class: "lc-switch",
  }
  if (o.bare)
    return raw(
      render(
        bareSwitch(label, input, rest, o.input_attributes, o.hint, o.error, o.unchecked_value),
      ),
    )
  return choice("switch", label as Child, input, rest, o.input_attributes, {
    hint: o.hint,
    error: o.error,
    unchecked_value: o.unchecked_value,
  })
}
export { switchControl as switch }
