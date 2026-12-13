/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, merge } from "../attributes.ts"
import type {
  LcFormStepsEchoProps,
  LcFormStepsProps,
  LcFormStepsStepProps,
} from "../generated/types.ts"
import { type Child, type Html, h, nothing } from "../jsx.ts"
import { parse } from "../spec.ts"
import { collect, lcLabel, part, scoped } from "../support.tsx"
import { LcButton } from "./button.tsx"
import { fieldMessages } from "./field.tsx"
import { LcFieldset } from "./fieldset.tsx"
import { stepperList } from "./stepper.tsx"

type Step = {
  title: Child
  label: Child
  hint: Child
  skipIf: unknown
  readyIf: unknown
  content: Child
  attributes: Attrs
}

/** What LcFormSteps collects: each Step records its fieldset, and Echo shows an earlier answer. */
const formStepsParts = (steps: Step[]) => ({
  /** Records a step; LcFormSteps renders the stepper and the fieldsets after its parts ran. */
  Step: ({ children, title, ...props }: LcFormStepsStepProps): Html => {
    const [{ label, hint, skipIf, readyIf }, rest] = parse("form_steps", "Step", props)
    lcLabel(title, "title")
    steps.push({
      title,
      label: label ?? title,
      hint,
      skipIf,
      readyIf,
      content: children,
      attributes: rest,
    })
    return nothing
  },

  /** What the field named name holds, filled in as each step shows. */
  Echo: ({ name, ...props }: LcFormStepsEchoProps): Html => {
    const [{ blank, filled }, rest] = parse("form_steps", "Echo", props)
    lcLabel(name, "name")
    return (
      <span
        {...attributes(
          {
            data: {
              slot: "form-steps-echo",
              lc_echo: name,
              lc_echo_blank: blank,
              lc_echo_filled: filled,
            },
          },
          rest,
        )}
      ></span>
    )
  },
})

/** One form in steps: each step is a fieldset, shown one at a time under a stepper. */
function FormSteps({ children, ...props }: LcFormStepsProps): Html {
  const [{ id, label, step: opening, submit, backLabel, nextLabel }, rest] = parse(
    "form_steps",
    "LcFormSteps",
    props,
  )
  lcLabel(id, "id")
  lcLabel(label, "label")
  const steps: Step[] = []
  collect(children, "LcFormSteps", formStepsParts(steps))
  if (steps.length === 0) throw new TypeError("LcFormSteps needs at least one Step")
  if ((steps[steps.length - 1] as Step).skipIf)
    throw new TypeError("the last Step of LcFormSteps can't have skipIf")
  const index = opening ?? 0
  if (!(index >= 0 && index < steps.length))
    throw new TypeError(
      `LcFormSteps: step ${opening} is not a Step, which are counted from 0 to ${steps.length - 1}`,
    )

  const indicators = steps.map((step, n) => ({
    title: step.label,
    value: String(step.label),
    href: `#${id}-${n + 1}`,
    attributes: {},
  }))
  const stepper = stepperList(indicators, index, label, {})
  const fieldsets = steps.map((step, n) => {
    const last = n === steps.length - 1
    // The Back and Next buttons only work with the controller, which shows them; the last step's submit works without it.
    const nav = (
      <div hidden={last && submit ? undefined : "hidden"} data-slot="form-steps-nav">
        {n === 0 ? null : (
          <LcButton variant="secondary" hidden data={{ slot: "form-steps-back" }}>
            {backLabel}
          </LcButton>
        )}
        {last ? null : (
          <LcButton hidden data={{ slot: "form-steps-next" }}>
            {nextLabel}
          </LcButton>
        )}
        {last && submit ? (
          <LcButton type="submit" data={{ slot: "form-steps-submit" }}>
            {submit}
          </LcButton>
        ) : null}
      </div>
    )
    const stepId = `${id}-${n + 1}`
    const fieldset = merge(
      {
        id: stepId,
        tabindex: -1,
        aria: { describedby: step.hint ? `${stepId}-hint` : null },
        data: {
          slot: "form-steps-step",
          current: n === index ? true : null,
          lc_skip_if: step.skipIf,
          lc_ready_if: step.readyIf,
        },
      },
      step.attributes,
    )
    return (
      <LcFieldset legend={step.title} {...fieldset}>
        {fieldMessages(stepId, step.hint, [])}
        {step.content}
        {nav}
      </LcFieldset>
    )
  })
  return (
    <div
      {...attributes(
        {
          id,
          class: "lc-form-steps",
          data: { slot: "form-steps", controller: "lc-form-steps", lc_form_steps_current: opening },
        },
        rest,
      )}
    >
      {stepper}
      {fieldsets}
    </div>
  )
}

export const LcFormSteps = Object.assign(scoped(FormSteps), {
  Step: part<LcFormStepsStepProps>("LcFormSteps", "Step"),
  Echo: part<LcFormStepsEchoProps>("LcFormSteps", "Echo"),
})
