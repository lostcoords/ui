/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass, merge } from "../attributes.ts"
import type { LcInputProps } from "../generated/types.ts"
import { type Child, type Html, h, render } from "../jsx.ts"
import { parse } from "../spec.ts"
import { locale } from "../translate.ts"
import { controlAttributes } from "./field.tsx"
import { LcIcon } from "./icon.tsx"
import { randomId } from "./icon_button.tsx"

/** What each type means for the keyboard and for autofill; a caller's attributes win. */
const TYPE_DEFAULTS: Record<string, Attrs> = {
  email: { autocapitalize: "none", spellcheck: false, autocomplete: "email" },
  tel: { autocomplete: "tel" },
  url: { autocapitalize: "none", spellcheck: false },
  otp: { type: "text", inputmode: "numeric", autocomplete: "one-time-code" },
}
const NUMERIC: Record<string, Attrs> = {
  integer: { type: "text", inputmode: "numeric", pattern: "[0-9]*", autocomplete: "off" },
  decimal: {
    type: "text",
    inputmode: "decimal",
    pattern: "[0-9]*[.,]?[0-9]*",
    autocomplete: "off",
  },
}
/** The types format: takes, whose value reads as one date or time. */
const FORMATTED = ["date", "month", "time", "datetime-local"]

const pad = (n: number) => String(n).padStart(2, "0")

/** A Date as the type's field reads it (UTC, as a case's { time } is): date, time, datetime-local, month, week. */
function dateText(type: string, at: Date): string {
  const day = `${at.getUTCFullYear()}-${pad(at.getUTCMonth() + 1)}-${pad(at.getUTCDate())}`
  const clock = `${pad(at.getUTCHours())}:${pad(at.getUTCMinutes())}`
  if (type === "time") return clock
  if (type === "month") return day.slice(0, 7)
  if (type === "datetime-local") return `${day}T${clock}`
  if (type === "week") {
    const thursday = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()))
    thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7))
    const first = Date.UTC(thursday.getUTCFullYear(), 0, 1)
    return `${thursday.getUTCFullYear()}-W${pad(Math.ceil(((+thursday - first) / 864e5 + 1) / 7))}`
  }
  if (type === "date") return day
  return `${day} ${clock}:${pad(at.getUTCSeconds())} UTC` // Ruby's Time#to_s, which any other type writes
}

const present = (value: unknown) =>
  value != null && value !== false && !(typeof value === "string" && value.trim() === "")

/** data-lc-autofocus: "" for true, "initial" for :initial; helpers/autofocus reads it. */
export const autofocusMark = (focusOnLoad: unknown): string | null =>
  focusOnLoad === "initial" ? "initial" : focusOnLoad ? "" : null

/** The id a control's counter or output is named from: the control's id, else its name, else a random one. */
function idBase(control: Attrs, fallback: string): string {
  const named = String(control.name ?? "")
    .replace(/\]\[|[^-\w]/g, "_")
    .replace(/_+$/, "")
  return String(control.id ?? "") || named || `${fallback}-${randomId()}`
}

/** The control's attributes for a field with a counter: the counter's id described by. */
export function charCountControl(control: Attrs): { output: string; control: Attrs } {
  const output = `${idBase(control, "lc-field")}-count`
  return { output, control: merge(control, { aria: { describedby: output } }) }
}

/** A field with its count under it, the characters it holds out of its maxlength, counted as the browser's maxlength counts them: UTF-16 units, a line break as one. */
export function charCounted(
  output: string,
  field: Child,
  box: Attrs,
  value: unknown,
  maxlength: unknown,
): Html {
  const text =
    typeof value === "string" || value == null ? String(value ?? "") : render(value as Child)
  const count = text.replaceAll("\r\n", "\n").length
  return (
    <span
      {...attributes(
        { class: "lc-char-count", data: { slot: "char-count", controller: "lc-char-count" } },
        box,
      )}
    >
      {field}
      <output id={output} data-slot="char-count-output">
        {present(maxlength) ? `${count} / ${maxlength}` : String(count)}
      </output>
    </span>
  )
}

/** The field around an <input>, from the attributes it is given. */
export function inputControl(
  type: string,
  passed: Attrs,
  field: Attrs,
  countValue?: unknown,
): Html {
  const given = Object.fromEntries(
    Object.entries(passed).map(([key, value]) => [
      key,
      value instanceof Date ? dateText(type, value) : value,
    ]),
  )
  const {
    size,
    variant,
    numeric,
    icon,
    trailing,
    format,
    charCount,
    focusOnLoad,
    inputAttributes,
  } = field
  let { leading } = field
  if (numeric && type !== "text") throw new TypeError("numeric types a number as text; drop type")
  if (icon && leading) throw new TypeError("pass icon or leading, not both")
  if (format && !FORMATTED.includes(type))
    throw new TypeError(`format writes out a date or time; type is ${type}`)
  if (format && charCount) throw new TypeError("pass format or charCount, not both")

  const preset = numeric ? (NUMERIC[numeric as string] as Attrs) : (TYPE_DEFAULTS[type] ?? {})
  if (icon) leading = <LcIcon name={icon as never} />
  const grouped = present(leading) || present(trailing)
  if (grouped && variant === "plain")
    throw new TypeError("a plain input has no field to hold an icon, leading or trailing")

  const look = lcClass(
    grouped ? "lc-input-group" : "lc-input",
    variant,
    variant === "plain" ? null : size,
    type === "otp" ? "otp" : null,
  )
  const [box, own] = controlAttributes(given, "input", (inputAttributes ?? {}) as Attrs)
  let control = merge(
    { type, data: { slot: "input", lc_autofocus: autofocusMark(focusOnLoad) }, ...preset },
    own,
  )
  const output = format ? `${idBase(control, "lc-input")}-format` : null
  if (format) control = merge(control, { aria: { describedby: output } })
  let counted: { output: string; control: Attrs } | null = null
  if (charCount) {
    counted = charCountControl(control)
    control = counted.control
  }
  // The outer element takes box: the format or charCount span, else the group's span, else the input.
  const outer = format || charCount ? {} : box
  const input = grouped ? (
    <span {...attributes({ class: look, data: { slot: "input-group" } }, outer)}>
      {present(leading) ? <span data-slot="input-leading">{leading as Child}</span> : null}
      <input {...attributes(control)} />
      {present(trailing) ? <span data-slot="input-trailing">{trailing as Child}</span> : null}
    </span>
  ) : (
    <input {...attributes(attributes({ class: look }, outer), control)} />
  )
  if (format)
    return (
      <span
        {...attributes(
          {
            class: "lc-input-format",
            data: {
              slot: "input-format",
              controller: "lc-date-format",
              lc_date_format_type: type,
              lc_date_format_style: format,
              lc_date_format_locale: locale(),
            },
          },
          box,
        )}
      >
        {input}
        <output id={output} data-slot="input-format-output" />
      </span>
    )
  return counted
    ? charCounted(counted.output, input, box, countValue ?? control.value, control.maxlength)
    : input
}

/** A text field. class lands on its outer element: the <input>, or the span around it with icon, leading, trailing or format; the input's own attributes, id and aria always reach the <input>. */
export function LcInput(props: LcInputProps): Html {
  const [options, rest] = parse("input", "LcInput", props)
  const { name, value, type } = options
  return inputControl(type as string, { name, value, ...rest }, options)
}
