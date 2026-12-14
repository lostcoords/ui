/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import type { LcCheckboxProps } from "../generated/types.ts"
import type { Html } from "../jsx.ts"
import { parse } from "../spec.ts"
import { choice } from "./choice.tsx"

/** A native checkbox in its label. A null label is for a row selector the row labels. */
export function LcCheckbox({ children, label, ...props }: LcCheckboxProps): Html {
  const [look, rest] = parse("checkbox", "LcCheckbox", props)
  return choice("checkbox", look, label, rest, children)
}
