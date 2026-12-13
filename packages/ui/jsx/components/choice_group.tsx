/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { merge } from "../attributes.ts"
import type { LcChoiceGroupProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { LcFieldset } from "./fieldset.tsx"

/** A fieldset with its checkboxes, radios or switches stacked. */
export function LcChoiceGroup({ children, ...props }: LcChoiceGroupProps): Html {
  const [{ legend, columns }, rest] = parse("choice_group", "LcChoiceGroup", props)
  return (
    <LcFieldset legend={legend} {...merge({ data: { slot: "choice-group" } }, rest)}>
      <div
        style={columns ? `--_lc-choice-columns: ${columns}` : undefined}
        data-slot="choice-group-items"
      >
        {children}
      </div>
    </LcFieldset>
  )
}
