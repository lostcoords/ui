/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { type Attrs, attributes, lcClass, merge } from "../attributes.ts"
import type { ProgressProps } from "../generated/types.ts"
import { type Child, type Html, h, render } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"

const blank = (value: unknown) => value == null || value === false || value === ""
const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high)

/** The text a gauge shows: value_text, false for none, else the percent. */
export function gaugeText(valueText: unknown, percent: number | null): string | null {
  if (valueText === false) return null
  if (!blank(valueText)) return String(valueText)
  return percent == null ? null : `${Math.round(percent)}%`
}

const strip = (label: unknown) =>
  (label instanceof Object ? render(label as Child) : String(label ?? "")).replace(/<[^>]*>/g, "")

/** The label and the value on one line, and the bar under them, named by the label's text. */
export function gauge(
  kind: string,
  label: Child,
  text: string | null,
  root: Attrs,
  parts: Record<string, string>,
  bar: Attrs,
  labelAttributes: Attrs | null,
  wrap?: (control: Html) => Child,
): Html {
  const line = [
    labelAttributes ? (
      <span {...attributes({ data: { slot: parts.label } }, labelAttributes)}>{label}</span>
    ) : null,
    text ? <span data-slot={parts.value}>{text}</span> : null,
  ].filter(Boolean)
  const header = line.length ? (
    <div aria-hidden="true" data-slot={parts.header}>
      {line}
    </div>
  ) : null
  const control = h(kind, attributes({ aria: { label: strip(label) } }, bar), text)
  return <div {...attributes({}, root)}>{[header, wrap ? wrap(control) : control]}</div>
}

/** A native <progress> under its label; without a value it is indeterminate. */
export function lcProgress(props: ProgressProps): Html {
  const [
    {
      label,
      value,
      max,
      value_text: valueText,
      tone,
      size,
      hide_label: hideLabel,
      label_attributes: labelAttributes,
      bar_attributes: barAttributes,
    },
    rest,
  ] = parse("progress", "lc_progress", props)
  lcLabel(label, "label")
  if (!(max > 0)) throw new TypeError("max: must be positive")
  const text = gaugeText(valueText, value == null ? null : (clamp(value, 0, max) * 100) / max)
  const bar = {
    value: value == null ? null : clamp(value, 0, max),
    max,
    aria: { valuetext: blank(valueText) ? null : text },
    data: { slot: "progress-bar" },
  }
  const root = merge(
    {
      class: lcClass("lc-progress", tone === "default" ? null : tone, size === "md" ? null : size),
      data: { slot: "progress" },
    },
    rest,
  )
  const parts = { header: "progress-header", label: "progress-label", value: "progress-value" }
  const sweep = value == null ? <span aria-hidden="true" data-slot="progress-sweep" /> : null
  return gauge(
    "progress",
    label,
    text,
    root,
    parts,
    merge(bar, barAttributes),
    hideLabel ? null : (labelAttributes ?? {}),
    (control) => <span data-slot="progress-track">{[control, sweep]}</span>,
  )
}
