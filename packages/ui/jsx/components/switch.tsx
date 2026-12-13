/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import type { LcSwitchProps } from "../generated/types.ts"
import { type Html, raw, render } from "../jsx.ts"
import { parse } from "../spec.ts"
import { bareSwitch, choice } from "./choice.tsx"

/** A checkbox drawn as a switch. bare is the input alone, for a row that is the label. */
export function LcSwitch({ label, ...props }: LcSwitchProps): Html {
  const [o, rest] = parse("switch", "LcSwitch", props)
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
      render(bareSwitch(label, input, rest, o.inputAttributes, o.hint, o.error, o.uncheckedValue)),
    )
  return choice("switch", label, input, rest, o.inputAttributes, {
    hint: o.hint,
    error: o.error,
    uncheckedValue: o.uncheckedValue,
  })
}
