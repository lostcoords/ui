/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, merge } from "../attributes.ts"
import type { StepperProps, StepperStepPartProps } from "../generated/types.ts"
import { type Child, Fragment, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { captureContent, lcLabel, linkTo } from "../support.tsx"
import { t } from "../translate.ts"
import { lcIcon } from "./icon.tsx"

/** A step of a stepper: its title, the value it is found by, where it links and its own attributes. */
export type Step = { title: Child; value: string; href: unknown; attributes: Attrs }

/** The builder lc_stepper yields: each step is recorded, and the list is drawn after the content ran. */
export class StepperBuilder {
  readonly steps: Step[] = []
  readonly signatures = { step: ["title"] }

  step = (props: StepperStepPartProps): null => {
    const { title, ...given } = props
    const [{ value, href }, rest] = parse("stepper", "step", given)
    lcLabel(title, "title")
    this.steps.push({
      title: title as Child,
      value: String(value ?? title),
      href,
      attributes: rest,
    })
    return null
  }
}

/** The ordered list of steps, those before index done, the one at index current and the rest upcoming. */
export function stepperList(steps: Step[], index: number, label: unknown, given: Attrs): Html {
  const done = t("lostcoords.ui.stepper.done")
  const items = steps.map((step, n) => {
    const state = n < index ? "done" : n === index ? "current" : "upcoming"
    const content = (
      <>
        <span aria-hidden="true" data-slot="stepper-marker">
          <span data-slot="stepper-number">{n + 1}</span>
          {lcIcon({ name: "check", variant: "mini" })}
        </span>
        <span data-slot="stepper-title">{step.title}</span>
        <span class="lc-sr-only" data-slot="stepper-status">
          {` ${done}`}
        </span>
      </>
    )
    const link = { aria: { current: n === index ? "step" : null }, data: { slot: "stepper-link" } }
    const item = step.href ? (
      linkTo(content, String(step.href), link)
    ) : (
      <span {...attributes(link)}>{content}</span>
    )
    return (
      <li {...attributes({ data: { slot: "stepper-step", state } }, step.attributes)}>{item}</li>
    )
  })
  return (
    <ol
      {...attributes(
        { class: "lc-stepper", aria: { label }, data: { slot: "stepper" } },
        merge(given),
      )}
    >
      {items}
    </ol>
  )
}

/** Where a person is in a sequence: an ordered list of steps, the current one marked aria-current="step". */
export function lcStepper(
  props: StepperProps,
  content?: Child | ((builder: StepperBuilder) => Child),
): Html {
  const [{ label, step, value }, rest] = parse("stepper", "lc_stepper", props)
  lcLabel(label, "label")
  if ((step == null) === (value == null))
    throw new TypeError("lc_stepper needs step: (an index) or value:, not both")
  const builder = new StepperBuilder()
  captureContent(content, builder)
  if (builder.steps.length === 0) throw new TypeError("lc_stepper needs at least one step")
  const index =
    step != null
      ? step >= 0 && step < builder.steps.length
        ? step
        : -1
      : builder.steps.findIndex((each) => each.value === String(value))
  if (index < 0)
    throw new TypeError(
      `${step != null ? `step: ${step}` : `value: ${JSON.stringify(value)}`} is not a step`,
    )
  return stepperList(builder.steps, index, label, rest)
}
