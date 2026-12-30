/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, flat, merge } from "../attributes.ts"
import { type Child, Fragment, type Html, h } from "../jsx.ts"
import { pieceAttrs, pieceDefaults, rootAttrs, rootDefaults } from "../root.ts"
import type { Options } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { controlAttributes, fieldMessages, messages } from "./field.tsx"
import type { IconName } from "./icon.tsx"
import { LcIconBadge } from "./icon_badge.tsx"

/** Rails' hidden_field_tag(name, value, id: nil). */
export const hiddenField = (name: unknown, value: unknown, disabled?: unknown): Html => (
  <input {...flat({ type: "hidden", name, value, disabled: disabled ? true : null })} />
)

/** The input alone, with its unchecked value's hidden field: a row that is the label names it. */
export function bareSwitch(label: unknown, look: Options, attributes: Attrs): Child {
  if (label || look.hint || messages(look.error).length)
    throw new TypeError(
      "bare renders the input alone, which the row around it labels; pass a null label, and no hint or error",
    )
  const merged = merge(
    pieceDefaults("switch", "input", look, inputDefaults(look)),
    merge(attributes, look.inputAttributes),
  )
  const hidden =
    merged.name && look.uncheckedValue != null
      ? hiddenField(merged.name, look.uncheckedValue, merged.disabled)
      : null
  return [hidden, <input {...flat(merged)} />]
}

const inputDefaults = (look: Options): Attrs => ({
  name: look.name,
  value: look.value,
  checked: look.checked,
})

/** A native checkbox, radio or switch in its label, wired to its hint and errors: the component's input piece is the control. */
export function choice(
  component: string,
  look: Options,
  label: Child,
  attrs: Attrs,
  content?: Child,
): Html {
  const [box, control] = controlAttributes(attrs, "input", look.inputAttributes)
  const merged = merge(pieceDefaults(component, "input", look, inputDefaults(look)), control)
  const aria = (merged.aria ?? {}) as Attrs
  lcLabel(label ?? aria.label ?? aria.labelledby, "label")
  const name = merged.name
  const base =
    (merged.id as string | undefined) ||
    (name ? `${name}_${merged.value}`.replace(/[^\w-]+/g, "_").replace(/_$/, "") : null)
  const hidden =
    name && look.uncheckedValue != null
      ? hiddenField(name, look.uncheckedValue, merged.disabled)
      : null
  const present = content != null && content !== false && String(content).trim() !== ""
  return choiceLabel(
    component,
    label,
    merged,
    base,
    {
      hint: look.hint,
      errors: messages(look.error),
      variant: look.variant ?? "default",
      icon: look.icon ?? null,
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
  const control = (
    <span {...pieceAttrs("choice", "control", {}, null)}>{render(merge(input, wiring))}</span>
  )
  const defaults = {
    data: { slot },
    class: variant === "chip" ? rootDefaults("toggle", {}).class : null,
  }
  return (
    <label {...rootAttrs("choice", { variant, bare: !label }, attrs, defaults)}>
      {label ? (
        <>
          {control}
          {icon ? <LcIconBadge icon={icon as IconName} size={8} aria={{ hidden: true }} /> : null}
          <span {...pieceAttrs("choice", "body", {}, null)}>
            <span
              {...pieceAttrs("choice", "label", {}, null, { id: base ? `${base}-label` : null })}
            >
              {label}
            </span>
            {fieldMessages(base, hint, errors, "span")}
            {content ? <span {...pieceAttrs("choice", "content", {}, null)}>{content}</span> : null}
          </span>
        </>
      ) : (
        control
      )}
    </label>
  )
}
