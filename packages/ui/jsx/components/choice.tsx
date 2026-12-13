/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, flat, lcClass, merge } from "../attributes.ts"
import { type Child, Fragment, type Html, h } from "../jsx.ts"
import { lcLabel } from "../support.tsx"
import { controlAttributes, fieldMessages, messages } from "./field.tsx"
import type { IconName } from "./icon.tsx"
import { LcIconBadge } from "./icon_badge.tsx"

/** Rails' hidden_field_tag(name, value, id: nil). */
export const hiddenField = (name: unknown, value: unknown, disabled?: unknown): Html => (
  <input {...flat({ type: "hidden", name, value, disabled: disabled ? true : null })} />
)

type Choice = {
  hint?: Child
  error?: unknown
  variant?: string
  icon?: string | null
  uncheckedValue?: unknown
}

/** The input alone, with its unchecked value's hidden field: a row that is the label names it. */
export function bareSwitch(
  label: unknown,
  input: Attrs,
  attributes: Attrs,
  inputAttributes: Attrs,
  hint: unknown,
  error: unknown,
  uncheckedValue: unknown,
): Child {
  if (label || hint || messages(error).length)
    throw new TypeError(
      "bare renders the input alone, which the row around it labels; pass a null label, and no hint or error",
    )
  const merged = merge(
    { ...input, data: { slot: "switch-input" } },
    merge(attributes, inputAttributes),
  )
  const hidden =
    merged.name && uncheckedValue != null
      ? hiddenField(merged.name, uncheckedValue, merged.disabled)
      : null
  return [hidden, <input {...flat(merged)} />]
}

/** A native checkbox, radio or switch in its label, wired to its hint and errors. */
export function choice(
  slot: string,
  label: Child,
  input: Attrs,
  attrs: Attrs,
  inputAttributes: Attrs,
  options: Choice,
  content?: Child,
): Html {
  const [box, control] = controlAttributes(attrs, "input", inputAttributes)
  const merged = merge({ ...input, data: { slot: `${slot}-input` } }, control)
  const aria = (merged.aria ?? {}) as Attrs
  lcLabel(label ?? aria.label ?? aria.labelledby, "label")
  const name = merged.name
  const base =
    (merged.id as string | undefined) ||
    (name ? `${name}_${merged.value}`.replace(/[^\w-]+/g, "_").replace(/_$/, "") : null)
  const hidden =
    name && options.uncheckedValue != null
      ? hiddenField(name, options.uncheckedValue, merged.disabled)
      : null
  const present = content != null && content !== false && String(content).trim() !== ""
  return choiceLabel(
    slot,
    label,
    merged,
    base,
    {
      hint: options.hint,
      errors: messages(options.error),
      variant: options.variant ?? "default",
      icon: options.icon ?? null,
      content: present ? content : null,
    },
    box,
    (wired) => [hidden, <input {...flat(wired)} />],
  )
}

/** The label around a choice. It gives the input's attributes, wired to the label's parts, to render. */
export function choiceLabel(
  slot: string,
  label: Child,
  input: Attrs,
  base: unknown,
  {
    hint,
    errors = [],
    variant = "default",
    icon = null,
    content = null,
  }: { hint?: Child; errors?: Child[]; variant?: string; icon?: string | null; content?: Child },
  attrs: Attrs,
  render: (wired: Attrs) => Child,
): Html {
  if (icon && variant !== "tile") throw new TypeError("icon leads a tile; variant tile draws it")
  const hasHint = hint != null && hint !== false && String(hint).trim() !== ""
  if (variant === "chip" && (hasHint || errors.length || content)) {
    throw new TypeError("variant chip is the label alone; it takes no hint, error or children")
  }
  const described = [
    base && hasHint ? `${base}-hint` : null,
    base && errors.length ? `${base}-error` : null,
  ]
    .filter(Boolean)
    .join(" ")
  const wiring = {
    aria: {
      labelledby: base && label ? `${base}-label` : null,
      describedby: described || null,
      invalid: errors.length ? true : null,
    },
  }
  const control = <span data-slot="choice-control">{render(merge(input, wiring))}</span>
  const classes = lcClass(
    "lc-choice",
    variant === "default" ? null : variant,
    label ? null : "bare",
  )
  return (
    <label {...attributes({ class: classes, data: { slot } }, attrs)}>
      {label ? (
        <>
          {control}
          {icon ? <LcIconBadge icon={icon as IconName} size={8} aria={{ hidden: true }} /> : null}
          <span data-slot="choice-body">
            <span id={base ? `${base}-label` : null} data-slot="choice-label">
              {label}
            </span>
            {fieldMessages(base, hint, errors, "span")}
            {content ? <span data-slot="choice-content">{content}</span> : null}
          </span>
        </>
      ) : (
        control
      )}
    </label>
  )
}
