/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { lcClass, merge } from "../attributes.ts"
import type { MeterProps } from "../generated/types.ts"
import type { Html } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { gauge, gaugeText } from "./progress.tsx"

/** A native <meter>: a measurement within a known range. */
export function lcMeter(props: MeterProps): Html {
  const [
    {
      label,
      value,
      min,
      max,
      low,
      high,
      optimum,
      value_text: valueText,
      size,
      hide_label: hideLabel,
      label_attributes: labelAttributes,
      bar_attributes: barAttributes,
    },
    rest,
  ] = parse("meter", "lc_meter", props)
  lcLabel(label, "label")
  if (!(max > min)) throw new TypeError("max: must be above min:")
  const graded = [low, high, optimum].some((limit) => limit != null && limit !== false)
  const text = gaugeText(
    valueText,
    ((Math.min(Math.max(value, min), max) - min) * 100) / (max - min),
  )
  const bar = {
    value,
    min,
    max,
    low,
    high,
    optimum,
    aria: { valuetext: valueText == null || valueText === false || valueText === "" ? null : text },
    data: { slot: "meter-bar" },
  }
  const root = merge(
    {
      class: lcClass("lc-meter", graded ? "graded" : null, size === "md" ? null : size),
      data: { slot: "meter" },
    },
    rest,
  )
  const parts = { header: "meter-header", label: "meter-label", value: "meter-value" }
  return gauge(
    "meter",
    label,
    text,
    root,
    parts,
    merge(bar, barAttributes),
    hideLabel ? null : (labelAttributes ?? {}),
  )
}
