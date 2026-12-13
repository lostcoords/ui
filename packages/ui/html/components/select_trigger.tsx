/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, lcClass, merge } from "../attributes.ts"
import type { SelectTriggerProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel, present } from "../support.tsx"
import { t } from "../translate.ts"
import { currentField } from "./field.tsx"
import { lcIcon as icon } from "./icon.tsx"

/** A button that shows the current value and opens something to change it. value is the visible content; content renders its own. */
export function lcSelectTrigger(props: SelectTriggerProps, content?: Child): Html {
  const { value, ...given } = props as SelectTriggerProps & { value?: Child }
  const [o, rest] = parse("select_trigger", "lc_select_trigger", given)
  const { label, popup, variant, size, text, block, icon: glyphName, selected } = o
  if (present(value as Child) && content != null)
    throw new TypeError("lc_select_trigger takes a value or a block, not both")
  if (!present(value as Child) && !present(content as Child))
    throw new TypeError("lc_select_trigger needs a value or a block")
  if (selected && variant === "field")
    throw new TypeError("selected: marks a chosen filter; a :field trigger holds a form value")
  const aria = (merge(rest).aria ?? {}) as Record<string, unknown>
  if ("pressed" in aria)
    throw new TypeError("a select trigger opens something; it never takes aria-pressed")
  if ("label" in aria)
    throw new TypeError("a select trigger is named by label: and its value; drop aria-label")
  if ("haspopup" in aria && String(aria.haspopup) !== String(popup))
    throw new TypeError(
      `aria-haspopup ${JSON.stringify(aria.haspopup)} disagrees with popup: ${JSON.stringify(popup)}`,
    )
  const active = currentField()
  const field = active && String(rest.id ?? "") === active.id ? active : null
  if (field) {
    if (label)
      throw new TypeError("inside lc_field the field's label names the trigger; drop label:")
    if ("labelledby" in aria)
      throw new TypeError("the field's label names the trigger; drop aria-labelledby")
  } else lcLabel(label, "label")
  const valueId = field ? `${field.id}-value` : null
  const body =
    content != null ? (
      <span id={valueId} data-slot="select-trigger-content">
        {content}
      </span>
    ) : (
      <span id={valueId} data-slot="select-trigger-value">
        {value}
      </span>
    )
  const name = field ? null : (
    <span class="lc-sr-only" data-slot="select-trigger-label">
      {t("lostcoords.ui.select_trigger.name", { label })}
    </span>
  )
  const glyph = glyphName ? icon({ name: glyphName, data: { icon: "inline-start" } }) : null
  const chevron = icon({ name: "chevron-down", variant: "mini", data: { icon: "inline-end" } })
  const defaults = {
    type: "button",
    class: lcClass(
      "lc-select-trigger",
      variant,
      size,
      text === "label" ? null : text,
      block ? "block" : null,
    ),
    aria: {
      haspopup: popup,
      expanded: popup === "menu" ? false : null,
      labelledby: field ? `${field.label_id} ${valueId}` : null,
    },
    data: { slot: "select-trigger", selected: selected ? true : null },
  }
  return <button {...attributes(defaults, rest)}>{[name, glyph, body, chevron]}</button>
}
