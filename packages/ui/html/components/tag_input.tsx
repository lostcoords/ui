/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, merge } from "../attributes.ts"
import type { TagInputProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel, parameterize, toJson } from "../support.tsx"
import { t } from "../translate.ts"
import { controlAttributes, currentField } from "./field.tsx"
import { lcIcon } from "./icon.tsx"

/** A chip. Its hidden input starts disabled: the comma field submits until the page takes over. */
function chip(name: string, text: string, label: string): Html {
  return (
    <li data-slot="tag-input-tag">
      <span data-slot="tag-input-text">{text}</span>
      <button type="button" aria-label={label} data-slot="tag-input-remove">
        {lcIcon({ name: "x-mark", variant: "micro" })}
      </button>
      <input type="hidden" name={name} value={text} disabled="disabled" />
    </li>
  )
}

/**
 * Tags as chips in a field. Each tag submits as name[]; without JavaScript it is one text field
 * holding the tags separated by commas.
 */
export function lcTagInput(props: TagInputProps): Html {
  const [{ name: given, value, suggestions, max, input_attributes: inputAttributes }, rest] = parse(
    "tag_input",
    "lc_tag_input",
    props,
  )
  lcLabel(given, "name")
  if (max != null && !(max > 0))
    throw new TypeError(`Invalid max: ${max}. It takes at least one tag`)

  const name = String(given).endsWith("[]") ? String(given) : `${given}[]`
  const tags = [
    ...new Set(
      ([] as unknown[])
        .concat(value ?? [])
        .map((text) => String(text).trim())
        .filter(Boolean),
    ),
  ]
  const [box, control] = controlAttributes(rest, "input", inputAttributes)
  const field = merge(
    {
      type: "text",
      class: "lc-tag-input-field",
      autocomplete: "off",
      enterkeyhint: "enter",
      data: { slot: "tag-input-field" },
    },
    control,
  )
  const aria = (field.aria ?? {}) as Attrs
  lcLabel(field.id ?? aria.label ?? aria.labelledby, "label")
  // The field holds only the tag being typed, so an empty one is no missing answer: it says so instead.
  delete field.required
  const options = ([] as unknown[]).concat(suggestions ?? [])
  const listId = options.length ? `${field.id ?? parameterize(name)}-suggestions` : null
  const within = currentField()
  // Read without JavaScript, so it is named and described as the field is.
  const fallback = (
    <input
      {...attributes({
        type: "text",
        name,
        value: tags.join(", "),
        class: "lc-tag-input-field",
        autocomplete: "off",
        disabled: field.disabled,
        aria: {
          labelledby: within?.label_id,
          label: within ? null : aria.label,
          describedby: aria.describedby,
          invalid: aria.invalid,
        },
        data: { slot: "tag-input-fallback" },
      })}
    />
  )
  const status = (
    <span
      class="lc-sr-only"
      role="status"
      {...attributes({
        data: {
          slot: "tag-input-status",
          added: t("lostcoords.ui.tag_input.added", { tag: "%{tag}" }),
          removed: t("lostcoords.ui.tag_input.removed", { tag: "%{tag}" }),
          duplicate: t("lostcoords.ui.tag_input.duplicate", { tag: "%{tag}" }),
          full: t("lostcoords.ui.tag_input.full", { count: max ?? 0 }),
        },
      })}
    ></span>
  )
  const remove = (text: string) => t("lostcoords.ui.tag_input.remove", { tag: text })
  return (
    <div
      {...attributes(
        {
          class: "lc-tag-input",
          data: { slot: "tag-input", lc_tag_input_max: max, lc_value: toJson(tags) },
        },
        box,
      )}
    >
      {fallback}
      <ul data-slot="tag-input-tags">{tags.map((text) => chip(name, text, remove(text)))}</ul>
      <input {...attributes({ ...field, list: listId })} />
      {listId ? (
        <datalist id={listId}>
          {options.map((suggestion) => (
            <option value={String(suggestion)}></option>
          ))}
        </datalist>
      ) : null}
      <template data-slot="tag-input-template">{chip(name, "%{tag}", remove("%{tag}"))}</template>
      {status}
    </div>
  )
}
