/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, merge } from "../attributes.ts"
import type {
  FormStepsEchoPartProps,
  FormStepsProps,
  FormStepsStepPartProps,
} from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { captureContent, lcLabel } from "../support.tsx"
import { lcButton } from "./button.tsx"
import { fieldMessages } from "./field.tsx"
import { lcFieldset } from "./fieldset.tsx"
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

/** The builder lc_form_steps yields: each step records its fieldset, and echo shows an earlier answer. */
export class FormStepsBuilder {
  readonly steps: Step[] = []
  readonly signatures = { step: ["title"], echo: ["name"] }

  step = (
    props: FormStepsStepPartProps,
    content?: Child | ((builder: FormStepsBuilder) => Child),
  ): null => {
    const { title, ...given } = props
    const [{ label, hint, skip_if: skipIf, ready_if: readyIf }, rest] = parse(
      "form_steps",
      "step",
      given,
    )
    lcLabel(title, "title")
    this.steps.push({
      title: title as Child,
      label: (label ?? title) as Child,
      hint,
      skipIf,
      readyIf,
      content: captureContent(content, this),
      attributes: rest,
    })
    return null
  }

  /** What the field named name holds, filled in as each step shows. */
  echo = (props: FormStepsEchoPartProps): Html => {
    const { name, ...given } = props
    const [{ blank, filled }, rest] = parse("form_steps", "echo", given)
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
  }
}

/** One form in steps: each step is a fieldset, shown one at a time under a stepper. */
export function lcFormSteps(
  props: FormStepsProps,
  content?: Child | ((builder: FormStepsBuilder) => Child),
): Html {
  const [{ id, label, step: opening, submit, back_label: backLabel, next_label: nextLabel }, rest] =
    parse("form_steps", "lc_form_steps", props)
  lcLabel(id, "id")
  lcLabel(label, "label")
  const builder = new FormStepsBuilder()
  captureContent(content, builder)
  const { steps } = builder
  if (steps.length === 0) throw new TypeError("lc_form_steps needs at least one step")
  if ((steps[steps.length - 1] as Step).skipIf)
    throw new TypeError("the last step of lc_form_steps can't have skip_if:")
  const index = opening ?? 0
  if (!(index >= 0 && index < steps.length))
    throw new TypeError(
      `step: ${opening} is not a step of lc_form_steps, which counts them from 0 to ${steps.length - 1}`,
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
        {n === 0
          ? null
          : lcButton(
              { variant: "secondary", hidden: true, data: { slot: "form-steps-back" } },
              backLabel as Child,
            )}
        {last
          ? null
          : lcButton({ hidden: true, data: { slot: "form-steps-next" } }, nextLabel as Child)}
        {last && submit
          ? lcButton({ type: "submit", data: { slot: "form-steps-submit" } }, submit as Child)
          : null}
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
    return lcFieldset({ legend: step.title, ...fieldset }, [
      fieldMessages(stepId, step.hint, []),
      step.content,
      nav,
    ])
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
