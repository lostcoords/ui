/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, flat, lcClass, merge } from "../attributes.ts"
import { elementAttributes } from "../generated/html.ts"
import type { ComboboxOptionProps, ComboboxProps, ComboboxResultsProps } from "../generated/types.ts"
import { type Child, Fragment, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel, present } from "../support.tsx"
import { t } from "../translate.ts"
import { currentField } from "./field.tsx"
import { glassClasses } from "./glass.tsx"
import { lcIcon } from "./icon.tsx"
import { lcSpinner } from "./spinner.tsx"

type Choice = [label: string, value: string, extra: Attrs]
type Pair = [label: string, value: string]

const CONTROL_GLOBAL = new Set([
  "id",
  "aria",
  "autofocus",
  "autocapitalize",
  "autocorrect",
  "enterkeyhint",
  "inputmode",
  "spellcheck",
  "tabindex",
  "writingsuggestions",
])

/** [box, control]: a form control's keywords split as Control says, input_attributes on the control's. */
function controlAttributes(given: Attrs, tag: string, inputAttributes: Attrs): [Attrs, Attrs] {
  const control: Attrs = {}
  const box: Attrs = {}
  for (const [key, value] of Object.entries(merge({}, given)))
    (CONTROL_GLOBAL.has(key) || elementAttributes[tag]?.has(key) ? control : box)[key] = value
  return [box, merge(control, inputAttributes)]
}

/** [label, value, option options] for each choice, as options_for_select reads them. */
function choicesOf(choices: unknown[]): Choice[] {
  return choices.map((choice) => {
    const [label, value, extra] = Array.isArray(choice) ? choice : [choice]
    return [String(label), String(value ?? label), (extra ?? {}) as Attrs]
  })
}

/** The chosen [label, value] pairs. choices: name their labels; src: is given them. */
function chosenOf(value: unknown, options: Choice[] | null, multiple: boolean): Pair[] {
  if (value == null || value === "") return []
  if (options) {
    const values = ([] as unknown[]).concat(multiple ? (value as unknown[]) : [value]).map(String)
    return options
      .filter(([, optionValue]) => values.includes(optionValue))
      .map(([label, optionValue]) => [label, optionValue])
  }
  const pairs = multiple ? (value as unknown[]) : [value]
  return pairs.map((pair) => {
    if (!Array.isArray(pair) || pair.length !== 2)
      throw new TypeError(
        `with src: value: is [label, value]${multiple ? ", or a list of them" : ""}`,
      )
    return [String(pair[0]), String(pair[1])]
  })
}

/** A chosen value of a multiple combobox: its label, a button that removes it, and the hidden input that sends it. */
function chip(name: unknown, label: string, value: string, disabled = false): Html {
  return (
    <li class="lc-combobox-chip" data-slot="combobox-chip" data-value={value}>
      <span data-slot="combobox-chip-label">{label}</span>
      <button
        type="button"
        aria-label={t("lostcoords.ui.combobox.remove", { label })}
        data-slot="combobox-chip-remove"
      >
        {lcIcon({ name: "x-mark", variant: "micro" })}
      </button>
      <input
        {...flat({
          type: "hidden",
          name: name as string,
          value,
          disabled: disabled ? true : null,
          data: { lc_label: label },
        })}
      />
    </li>
  )
}

/** One option: its label, an optional line of detail and leading content, and a check while it is chosen. */
export function lcComboboxOption(
  props: ComboboxOptionProps & { label: Child; value?: unknown },
  content?: Child,
): Html {
  const { label, value: given, ...rest } = props
  const [{ detail, keywords, leading, selected }, attrs] = parse(
    "combobox_option",
    "lc_combobox_option",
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
      {lcIcon({ name: "check", variant: "mini", data: { slot: "combobox-option-check" } })}
      {content}
    </div>
  )
}

/** Without JavaScript the choices are a native select, named as the field is; lc-combobox disables and hides it. */
function fallback(
  id: string,
  name: unknown,
  options: Choice[],
  chosen: Pair[],
  multiple: boolean,
  named: Attrs,
  attrs: Attrs,
): Html {
  const normal = merge({}, attrs)
  const aria = Object.fromEntries(
    Object.entries((normal.aria ?? {}) as Attrs).filter(([key]) =>
      ["describedby", "invalid", "required"].includes(key),
    ),
  )
  const selected = new Set(chosen.map(([, value]) => value))
  const select = (
    <select
      {...flat({
        id: `${id}-select`,
        name: name as string,
        multiple,
        required: attrs.required as boolean,
        disabled: attrs.disabled as boolean,
        aria: { ...aria, ...named },
        data: { slot: "select" },
      })}
    >
      {multiple ? null : <option value="" label=" " />}
      {options.map(([label, value]) => (
        <option {...flat({ value, selected: selected.has(value) })}>{label}</option>
      ))}
    </select>
  )
  return (
    <span class={lcClass("lc-select", multiple ? "list" : null)} data-slot="combobox-fallback">
      {select}
    </span>
  )
}

/** The field: chips for a multiple choice, the text input and what marks it as a list. */
function field(
  id: string,
  name: unknown,
  src: unknown,
  chosen: Pair[],
  placeholder: unknown,
  multiple: boolean,
  icon: unknown,
  size: string,
  attrs: Attrs,
  label: unknown,
  hidden: boolean,
): Html {
  const text = multiple ? null : chosen[0]?.[0]
  const input = merge(
    {
      type: "text",
      name: present(src as Child) ? name : null,
      value: text,
      placeholder,
      autocomplete: "off",
      autocapitalize: "off",
      spellcheck: false,
      data: { slot: "input" },
    },
    attrs,
    {
      id,
      role: "combobox",
      aria: { label, autocomplete: "list", expanded: false, controls: `${id}-listbox` },
    },
  )
  const chips = multiple ? (
    <ul data-slot="combobox-chips">
      {chosen.map(([chipLabel, value]) => chip(name, chipLabel, value, !present(src as Child)))}
    </ul>
  ) : null
  const trailing = present(src as Child)
    ? lcSpinner({ size: "sm", label: null, data: { slot: "combobox-spinner" } })
    : lcIcon({ name: "chevron-up-down", variant: "mini", data: { slot: "combobox-toggle" } })
  const look = lcClass("lc-combobox-field", size === "md" ? null : size)
  return (
    <span {...flat({ class: `lc-input-group ${look}`, hidden, data: { slot: "combobox-field" } })}>
      {icon ? lcIcon({ name: icon as string, data: { slot: "input-leading" } }) : null}
      {chips}
      <input {...flat(input)} />
      {trailing}
    </span>
  )
}

/** The popup: a listbox in a top-layer panel placed under the field, and the note for no options or a failed load. */
function panel(
  id: string,
  options: Choice[] | null,
  chosen: Pair[],
  multiple: boolean,
  named: Attrs,
): Html {
  const values = chosen.map(([, value]) => value)
  const rows = options ? (
    options.map(([label, value, extra]) =>
      lcComboboxOption({ label, value, ...extra, selected: values.includes(value) } as never),
    )
  ) : (
    <div id={`${id}-results`} data-slot="combobox-results" />
  )
  return (
    <div
      {...flat({
        id: `${id}-panel`,
        popover: "manual",
        class: `lc-panel lc-combobox-panel ${glassClasses("menu")}`,
        data: { slot: "combobox-panel", side: "bottom", align: "start" },
      })}
    >
      <div
        {...flat({
          id: `${id}-listbox`,
          role: "listbox",
          aria: { ...named, multiselectable: multiple ? true : null },
          data: { slot: "combobox-listbox" },
        })}
      >
        {rows}
      </div>
      <p hidden="hidden" data-slot="combobox-empty" />
    </div>
  )
}

/** A text field that suggests options as the person types: the ARIA combobox with a listbox popup. */
export function lcCombobox(props: ComboboxProps): Html {
  const [options, given] = parse("combobox", "lc_combobox", props)
  const {
    id,
    label,
    choices,
    src,
    param,
    value,
    placeholder,
    free_text: freeText,
    multiple,
    empty,
    icon,
    size,
    input_attributes: inputAttributes,
  } = options
  let { name } = options
  lcLabel(id, "id")
  const [box, attrs] = controlAttributes(given, "input", inputAttributes ?? {})
  const inField = currentField()
  const withField = inField && String(id) === inField.id ? inField : null
  if (choices && src) throw new TypeError("lc_combobox takes choices: or src:, not both")
  if (choices == null && !present(src)) throw new TypeError("lc_combobox needs choices: or src:")
  if (!withField) lcLabel(label, "label")
  if (multiple && name && !String(name).endsWith("[]")) name = `${name}[]`
  const list = choices ? choicesOf(choices) : null
  const chosen = chosenOf(value, list, multiple)
  const named = withField ? { labelledby: withField.label_id } : { label }
  const root = {
    slot: "combobox",
    controller: "lc-combobox",
    lc_combobox_src: present(src) ? src : null,
    lc_combobox_param: param,
    lc_combobox_free_text: freeText,
    lc_combobox_multiple: multiple,
    lc_combobox_empty: empty,
    lc_combobox_error_text: t("lostcoords.ui.combobox.error"),
    lc_combobox_one: t("lostcoords.ui.combobox.results.one", { count: "%{count}" }),
    lc_combobox_other: t("lostcoords.ui.combobox.results.other", { count: "%{count}" }),
    lc_value: name ? JSON.stringify(chosen.map(([, v]) => v)) : null,
  }
  return (
    <div {...attributes({ class: "lc-combobox" }, box, { data: root })}>
      {list ? fallback(id, name, list, chosen, multiple, named, attrs) : null}
      {field(
          id,
          name,
          src,
          chosen,
          placeholder,
          multiple,
          icon,
          size,
          attrs,
          withField ? null : label,
          list != null,
        )}
      {multiple ? null : (
        <input
          {...flat({
            type: "hidden",
            name,
            value: chosen[0]?.[1],
            disabled: true,
            data: { slot: "combobox-value", lc_label: chosen[0]?.[0] },
          })}
        />
      )}
      {multiple && name ? (
        <input {...flat({ type: "hidden", name, value: "", data: { slot: "combobox-value" } })} />
      ) : null}
      {multiple ? (
        <template data-slot="combobox-chip-template">{chip(name, "%{label}", "")}</template>
      ) : null}
      {panel(id, list, chosen, multiple, named)}
      <p class="lc-sr-only" role="status" aria-atomic="true" data-slot="combobox-status" />
    </div>
  )
}

/**
 * The answer to a combobox's request: its options in an element with the id of the results the field loads.
 * It is id:'s, or the frame the request names in Turbo-Frame, which a server passes as `turboFrame` (the
 * Rails helper reads the header).
 */
export function lcComboboxResults(
  props: ComboboxResultsProps,
  content?: Child,
  request: { turboFrame?: string | null } = {},
): Html {
  const [{ id }, attrs] = parse("combobox_results", "lc_combobox_results", props)
  const frame = id ? `${id}-results` : request.turboFrame
  if (!frame) throw new TypeError("lc_combobox_results needs id: outside a combobox request")
  return h("turbo-frame", attributes({ data: { slot: "combobox-results" } }, attrs, { id: frame }), content)
}
