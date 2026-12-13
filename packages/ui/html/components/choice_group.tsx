/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { merge } from "../attributes.ts"
import type { ChoiceGroupProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcFieldset as fieldset } from "./fieldset.tsx"

/** A fieldset with its checkboxes, radios or switches stacked. */
export function lcChoiceGroup(props: ChoiceGroupProps, content?: Child): Html {
  const [{ legend }, rest] = parse("choice_group", "lc_choice_group", props)
  return fieldset(
    { legend, ...merge({ data: { slot: "choice-group" } }, rest) } as never,
    <div data-slot="choice-group-items">{content}</div>,
  )
}
