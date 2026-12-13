/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes } from "../attributes.ts"
import type { LcComboboxResultsProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** The answer to a combobox's request: its options in an element with the id of the results the field loads. */
export function LcComboboxResults({ children, ...props }: LcComboboxResultsProps): Html {
  const [{ id }, attrs] = parse("combobox_results", "LcComboboxResults", props)
  if (!id) throw new TypeError("LcComboboxResults needs id")
  return h(
    "turbo-frame",
    attributes({ data: { slot: "combobox-results" } }, attrs, { id: `${id}-results` }),
    children,
  )
}
