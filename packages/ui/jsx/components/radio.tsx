/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import type { LcRadioProps } from "../generated/types.ts"
import type { Html } from "../jsx.ts"
import { parse } from "../spec.ts"
import { choice } from "./choice.tsx"

/** A native radio in its label. */
export function LcRadio({ children, label, ...props }: LcRadioProps): Html {
  const [look, rest] = parse("radio", "LcRadio", props)
  return choice("radio", look, label, rest, children)
}
