/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { type Attrs, attributes, merge } from "../attributes.ts"
import type { LcProgressProps } from "../generated/types.ts"
import { type Child, type Html, h, render } from "../jsx.ts"
import { pieceAttrs, rootAttrs } from "../root.ts"
import { type Options, parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"

const blank = (value: unknown) => value == null || value === false || value === ""
const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high)

/** The text a gauge shows: valueText, false for none, else the percent. */
export function gaugeText(valueText: unknown, percent: number | null): string | null {
  if (valueText === false) return null
  if (!blank(valueText)) return String(valueText)
  return percent == null ? null : `${Math.round(percent)}%`
}

const strip = (label: unknown) =>
  (label instanceof Object ? render(label as Child) : String(label ?? "")).replace(/<[^>]*>/g, "")

/** The label and the value on one line, and the bar under them, named by the label's text. The pieces are the table's. */
export function gauge(
  component: string,
  options: Options,
  label: Child,
  text: string | null,
  root: Attrs,
  bar: Attrs,
  wrap?: (control: Html) => Child,
): Html {
  const line = [
    options.hideLabel ? null : (
      <span {...pieceAttrs(component, "label", options, null)}>{label}</span>
    ),
    text ? <span {...pieceAttrs(component, "value", options, null)}>{text}</span> : null,
  ].filter(Boolean)
  const header = line.length ? (
    <div {...pieceAttrs(component, "header", options, null, { aria: { hidden: true } })}>
      {line}
    </div>
  ) : null
  const control = h(
    component,
    pieceAttrs(component, "bar", options, null, merge({ aria: { label: strip(label) } }, bar)),
    text,
  )
  return <div {...attributes({}, root)}>{[header, wrap ? wrap(control) : control]}</div>
}

/** A native <progress> under its label; without a value it is indeterminate. */
export function LcProgress(props: LcProgressProps): Html {
  const [options, rest] = parse("progress", "LcProgress", props)
  const { label, value, max, valueText } = options
  lcLabel(label, "LcProgress label")
  if (!(max > 0)) throw new TypeError("LcProgress: max must be positive")
  const text = gaugeText(valueText, value == null ? null : (clamp(value, 0, max) * 100) / max)
  const bar = {
    value: value == null ? null : clamp(value, 0, max),
    max,
    aria: { valuetext: blank(valueText) ? null : text },
  }
  const sweep =
    value == null ? (
      <span {...pieceAttrs("progress", "sweep", options, null, { aria: { hidden: true } })} />
    ) : null
  return gauge(
    "progress",
    options,
    label,
    text,
    rootAttrs("progress", options, rest),
    bar,
    (control) => (
      <span {...pieceAttrs("progress", "track", options, null)}>{[control, sweep]}</span>
    ),
  )
}
