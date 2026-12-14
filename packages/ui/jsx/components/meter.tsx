/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import type { LcMeterProps } from "../generated/types.ts"
import type { Html } from "../jsx.ts"
import { rootAttrs } from "../root.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { gauge, gaugeText } from "./progress.tsx"

/** A native <meter>: a measurement within a known range. */
export function LcMeter(props: LcMeterProps): Html {
  const [options, rest] = parse("meter", "LcMeter", props)
  const { label, value, min, max, low, high, optimum, valueText } = options
  lcLabel(label, "LcMeter label")
  if (!(max > min)) throw new TypeError("LcMeter: max must be above min")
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
  }
  return gauge("meter", options, label, text, rootAttrs("meter", { ...options, graded }, rest), bar)
}
