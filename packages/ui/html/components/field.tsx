/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, flat, lcClass, merge } from "../attributes.ts"
import { elementAttributes } from "../generated/html.ts"
import type { FieldProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { t } from "../translate.ts"

/** What a control inside a field reads: its id and its label's. */
export type FieldState = { id: string; label_id: string }
let current: FieldState | null = null

/** The field the code running now is inside, if any. */
export const currentField = (): FieldState | null => current

/** Runs content with field as the current one; a nested field restores the outer one. */
export function withinField<T>(field: FieldState | null, run: () => T): T {
  const previous = current
  current = field
  try {
    return run()
  } finally {
    current = previous
  }
}

const GLOBAL = new Set(
  "id aria autofocus autocapitalize autocorrect enterkeyhint inputmode spellcheck tabindex writingsuggestions".split(
    " ",
  ),
)

/** [box, control]: a form control's keywords split between the box drawn around it and the control, input_attributes on the control's. */
export function controlAttributes(
  attributes: Attrs,
  tag: string,
  inputAttributes: Attrs = {},
): [Attrs, Attrs] {
  const control: Attrs = {}
  const box: Attrs = {}
  for (const [key, value] of Object.entries(merge(attributes))) {
    if (GLOBAL.has(key) || elementAttributes[tag]?.has(key)) control[key] = value
    else box[key] = value
  }
  return [box, merge(control, inputAttributes)]
}

/** Strings and Html of an option that may be one, several or none, without the blank ones. */
export const messages = (value: unknown): Child[] =>
  ([] as unknown[])
    .concat(value ?? [])
    .filter((item) => item != null && item !== false && String(item).trim() !== "") as Child[]

/** The hint and the errors under a control. An error starts with a hidden "Error: ". */
export function fieldMessages(id: unknown, hint: Child, errors: Child[], as = "p"): Html[] {
  const out: Html[] = []
  if (hint != null && hint !== false && String(hint).trim() !== "")
    out.push(h(as, { id: id ? `${id}-hint` : null, "data-slot": "field-description" }, hint))
  if (errors.length) {
    const joined = errors.flatMap((error, index) => (index ? [<br />, error] : [error]))
    out.push(
      h(
        as,
        { id: id ? `${id}-error` : null, "data-slot": "field-error" },
        <span class="lc-sr-only">{t("lostcoords.ui.field.error_prefix")}</span>,
        joined,
      ),
    )
  }
  return out
}

type Builder = Attrs & { id: string }

/** A label, a control, a hint and the control's errors. The content may be a function of the control's attributes: spread them into the control. */
export function lcField(props: FieldProps, content?: Child | ((control: Builder) => Child)): Html {
  const [{ label, id, hint, error, required, optional, size }, rest] = parse(
    "field",
    "lc_field",
    props,
  )
  lcLabel(label, "label")
  lcLabel(id, "id")
  if (required && optional) throw new TypeError("a field is required or optional, not both")
  const errors = messages(error)
  const described = [hint ? `${id}-hint` : null, errors.length ? `${id}-error` : null].filter(
    Boolean,
  )
  const control = {
    id,
    required: required ? true : null,
    aria: {
      describedby: described.length ? described.join(" ") : null,
      invalid: errors.length ? true : null,
      required: required ? true : null,
    },
  }
  const note = optional ? (
    <span data-slot="field-optional">{t("lostcoords.ui.field.optional")}</span>
  ) : null
  const modifier = size === "md" ? null : size
  const body =
    content === undefined
      ? null
      : withinField({ id: String(id), label_id: `${id}-label` }, () =>
          typeof content === "function" ? content({ ...flat(control), id } as Builder) : content,
        )
  return (
    <div
      {...attributes(
        {
          class: lcClass("lc-field", modifier),
          data: { slot: "field", invalid: errors.length ? true : null },
        },
        rest,
      )}
    >
      <label
        id={`${id}-label`}
        for={id}
        class={lcClass("lc-label", modifier)}
        data-slot="field-label"
      >
        {label}
        {note ? " " : null}
        {note}
      </label>
      {body}
      {fieldMessages(id, hint, errors)}
    </div>
  )
}
