/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, merge } from "../attributes.ts"
import type { LcStepperProps, LcStepperStepProps } from "../generated/types.ts"
import { type Child, Fragment, type Html, h, nothing } from "../jsx.ts"
import { parse } from "../spec.ts"
import { collect, lcLabel, linkTo, part, scoped } from "../support.tsx"
import { t } from "../translate.ts"
import { LcIcon } from "./icon.tsx"

/** A step of a stepper: its title, the value it is found by, where it links and its own attributes. */
export type Step = { title: Child; value: string; href: unknown; attributes: Attrs }

/** What LcStepper collects: each step is recorded, and the list is drawn after the parts ran. */
const stepperParts = (steps: Step[]) => ({
  Step: ({ title, ...given }: LcStepperStepProps): Html => {
    const [{ value, href }, rest] = parse("stepper", "Step", given)
    lcLabel(title, "title")
    steps.push({
      title: title as Child,
      value: String(value ?? title),
      href,
      attributes: rest,
    })
    return nothing
  },
})

/** The ordered list of steps, those before index done, the one at index current and the rest upcoming. */
export function stepperList(steps: Step[], index: number, label: unknown, given: Attrs): Html {
  const done = t("lostcoords.ui.stepper.done")
  const items = steps.map((step, n) => {
    const state = n < index ? "done" : n === index ? "current" : "upcoming"
    const content = (
      <>
        <span aria-hidden="true" data-slot="stepper-marker">
          <span data-slot="stepper-number">{n + 1}</span>
          <LcIcon name="check" variant="mini" />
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

/** Where a person is in a sequence: an ordered list of steps (`<LcStepper.Step>`), the current one marked aria-current="step". */
function Stepper({ children, ...props }: LcStepperProps): Html {
  const [{ label, step, value }, rest] = parse("stepper", "LcStepper", props)
  lcLabel(label, "label")
  if ((step == null) === (value == null))
    throw new TypeError("LcStepper needs step (an index) or value, not both")
  const steps: Step[] = []
  collect(children, "LcStepper", stepperParts(steps))
  if (steps.length === 0) throw new TypeError("LcStepper needs at least one Step")
  const index =
    step != null
      ? step >= 0 && step < steps.length
        ? step
        : -1
      : steps.findIndex((each) => each.value === String(value))
  if (index < 0)
    throw new TypeError(
      `LcStepper: ${step != null ? `step ${step}` : `value ${JSON.stringify(value)}`} is not a Step`,
    )
  return stepperList(steps, index, label, rest)
}

export const LcStepper = Object.assign(scoped(Stepper), {
  Step: part<LcStepperStepProps>("LcStepper", "Step"),
})
