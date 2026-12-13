/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, lcClass, merge } from "../attributes.ts"
import type { FieldsetProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { fieldMessages, messages } from "./field.tsx"

/** Names a group of controls that no single label can: toggles, a picker, several inputs. The legend's slot follows the fieldset's. */
export function lcFieldset(props: FieldsetProps, content?: Child): Html {
  const [{ legend, id, hint, error, size, skip_if: skipIf }, rest] = parse(
    "fieldset",
    "lc_fieldset",
    props,
  )
  lcLabel(legend, "legend")
  const errors = messages(error)
  const described =
    [id && hint ? `${id}-hint` : null, id && errors.length ? `${id}-error` : null]
      .filter(Boolean)
      .join(" ") || null
  const modifier = size === "md" ? null : size
  const defaults = {
    id,
    class: lcClass("lc-fieldset", modifier),
    aria: { describedby: described },
    data: { slot: "fieldset", invalid: errors.length ? true : null, lc_skip_if: skipIf },
  }
  const merged = merge(defaults, rest)
  const slot = (merged.data as Record<string, unknown> | undefined)?.slot
  return (
    <fieldset {...attributes(merged)}>
      <legend class={lcClass("lc-label", modifier)} data-slot={`${slot}-legend`}>
        {legend}
      </legend>
      {content}
      {fieldMessages(id, hint, errors)}
    </fieldset>
  )
}
