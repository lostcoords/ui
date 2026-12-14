/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import type { LcSwitchProps } from "../generated/types.ts"
import { type Html, raw, render } from "../jsx.ts"
import { parse } from "../spec.ts"
import { bareSwitch, choice } from "./choice.tsx"

/** A checkbox drawn as a switch. bare is the input alone, for a row that is the label. */
export function LcSwitch({ label, ...props }: LcSwitchProps): Html {
  const [look, rest] = parse("switch", "LcSwitch", props)
  return look.bare
    ? raw(render(bareSwitch(label, look, rest)))
    : choice("switch", look, label, rest)
}
