/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes } from "../attributes.ts"
import type { LcComboboxOptionProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel, present } from "../support.tsx"
import { LcIcon } from "./icon.tsx"

/** One option: its label, an optional line of detail and leading content, and a check while it is chosen. */
export function LcComboboxOption({ label, value: given, ...rest }: LcComboboxOptionProps): Html {
  const [{ detail, keywords, leading, selected }, attrs] = parse(
    "combobox_option",
    "LcComboboxOption",
    rest,
  )
  lcLabel(label, "label")
  const value = given ?? label
  const defaults = {
    class: "lc-combobox-option",
    data: {
      slot: "combobox-option",
      value: String(value),
      lc_combobox_keywords: present(keywords) ? keywords : null,
    },
  }
  return (
    <div
      {...attributes(defaults, attrs, {
        role: "option",
        aria: { selected: selected ? "true" : "false" },
      })}
    >
      {leading ? (
        <span aria-hidden="true" data-slot="combobox-option-leading">
          {leading}
        </span>
      ) : null}
      <span data-slot="combobox-option-text">
        <span data-slot="combobox-option-label">{label}</span>
        {present(detail) ? <span data-slot="combobox-option-detail">{detail}</span> : null}
      </span>
      <LcIcon name="check" variant="mini" data-slot="combobox-option-check" />
    </div>
  )
}
