/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { type Attrs, flat, lcClass, merge, normalizeAttributes } from "../attributes.ts"
import { viaOptions } from "../generated/html.ts"
import { specs } from "../generated/specs.ts"
import type {
  IconButtonLinkToProps,
  IconButtonProps,
  IconButtonToProps,
} from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { isAttribute, parse } from "../spec.ts"
import { formButton, lcLabel, linkTo } from "../support.tsx"
import { glassClasses } from "./glass.tsx"
import { lcIcon } from "./icon.tsx"

const ALPHANUMERIC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
/** Eight random letters and digits, as SecureRandom.alphanumeric(8). */
export const randomId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => ALPHANUMERIC[byte % 62]).join("")

const filled = (value: unknown) =>
  typeof value === "string" ? value.trim() !== "" : value != null && value !== false

/** A span that names or describes its trigger with a tip (lc_tooltip's markup). The block gets the attributes that wire the trigger. */
export function tooltipSpan(
  text: string,
  describes: boolean,
  id: string | null,
  side: string,
  attributes: Attrs,
  trigger: (wiring: Attrs) => Child,
): Html {
  lcLabel(text, "text")
  if (id !== null) lcLabel(id, "id")
  const tipId = id ?? (describes ? `lc-tooltip-${randomId()}` : null)
  const content = (
    <span
      {...flat({
        id: tipId,
        popover: "manual",
        role: describes ? "tooltip" : null,
        aria: { hidden: describes ? null : true },
        data: { slot: "tooltip-content", side, align: "center" },
      })}
    >
      {text}
    </span>
  )
  return (
    <span {...flat(merge({ class: "lc-tooltip", data: { slot: "tooltip" } }, attributes))}>
      {[trigger(describes ? { aria: { describedby: tipId } } : {}), content]}
    </span>
  )
}

/** The classes alone, for a component whose control is an icon button with its own wiring. quiet: stays out of the way until hovered, focused or open. */
export function iconButtonClasses(look: Attrs, quiet = false): string {
  const [{ size, icon_size: iconSize, shape, variant, tone, elevated }] = parse(
    "icon_button",
    "lc_icon_button",
    look,
  )
  if (elevated && variant === "glass")
    throw new TypeError(
      "elevated: lifts a button off what is behind it; a glass one already floats",
    )
  const inner = iconSize ?? size
  const classes = lcClass(
    "lc-icon-button",
    variant,
    tone === "default" ? null : tone,
    size,
    inner === size ? null : `icon-${inner}`,
    shape === "round" ? null : shape,
    elevated ? "elevated" : null,
    quiet ? "quiet" : null,
  )
  return [classes, variant === "glass" ? glassClasses("bar") : null].filter(Boolean).join(" ")
}

function controlAttributes(label: unknown, look: Attrs, defaults: Attrs, attributes: Attrs): Attrs {
  const { size, icon_size, shape, variant, tone, elevated } = look
  const classes = iconButtonClasses({ size, icon_size, shape, variant, tone, elevated })
  const merged = merge(
    { ...defaults, class: classes, aria: { label }, data: { slot: "icon-button" } },
    attributes,
  )
  if (!filled(label) || !filled((merged.aria as Attrs | undefined)?.label))
    throw new TypeError("lc_icon_button requires a nonblank accessible label")
  return merged
}

/** [outer, control]: the attributes of the outer element and of the button. With a tooltip the span around takes the attributes, so a keyword only a button takes raises, naming button_attributes:. */
export function outerAndControl(
  component: string,
  taker: string,
  tooltip: unknown,
  attributes: Attrs,
  buttonAttributes: Attrs,
): [Attrs, Attrs] {
  if (tooltip == null || tooltip === false) return [{}, merge(attributes, buttonAttributes)]
  const via = new Set(
    (specs[component]?.takers[taker]?.element?.via ?? []).flatMap((name) => [
      ...(viaOptions[name] ?? []),
    ]),
  )
  const own: Attrs = {}
  const outer: Attrs = {}
  for (const [key, value] of Object.entries(normalizeAttributes(attributes)))
    (via.has(key) ? own : outer)[key] = value
  const stray = Object.keys(outer).filter((key) => !isAttribute(key, ["span"], []))
  if (stray.length)
    throw new TypeError(
      `${taker} with tooltip: puts ${stray.map((key) => `${key}:`).join(", ")} on the span around the button; pass ${stray.length === 1 ? "it" : "them"} in button_attributes:`,
    )
  return [outer, merge(own, buttonAttributes)]
}

/** [attributes with the description, the badge and its hidden description]: count: draws the number on the corner, for the eye only. */
function withCount(attributes: Attrs, count: unknown, countLabel: unknown): [Attrs, Child] {
  if (typeof count === "number" && count < 0)
    throw new TypeError("count: is a whole number of 0 or more")
  if (countLabel && count == null)
    throw new TypeError("count_label: describes count:; pass a count")
  if (typeof count !== "number" || !(count > 0)) return [attributes, null]
  const id = `${filled(attributes.id) ? attributes.id : `lc-count-${randomId()}`}-count`
  const spoken = countLabel
    ? String(countLabel).replaceAll("%{count}", String(count))
    : String(count)
  const badge = (
    <span
      aria-hidden="true"
      data-slot="icon-button-count"
      data-count={count > 99 ? "99+" : String(count)}
    />
  )
  const description = <span {...flat({ id, hidden: true })}>{spoken}</span>
  return [merge(attributes, { aria: { describedby: id } }), [badge, description]]
}

export function wrapped(
  label: unknown,
  tooltip: unknown,
  outer: Attrs,
  control: (wiring: Attrs) => Child,
): Child {
  if (tooltip == null || tooltip === false) return control({})
  return tooltip === true
    ? tooltipSpan(String(label), false, null, "top", outer, control)
    : tooltipSpan(String(tooltip), true, null, "top", outer, control)
}

function glyph(name: unknown, badge: Child, content: Child): Child {
  if (!name && content == null) throw new TypeError("Pass icon: or a block")
  return [content != null ? content : lcIcon({ name: name as string }), badge]
}

/** A button that is only an icon, named by label. class: lands on its outer element; button_attributes: always reach the button. */
export function lcIconButton(props: IconButtonProps & { label: string }, content?: Child): Html {
  const { label, ...given } = props
  const [look, attributes] = parse("icon_button", "lc_icon_button", given)
  const [outer, base] = outerAndControl(
    "icon_button",
    "lc_icon_button",
    look.tooltip,
    attributes,
    look.button_attributes,
  )
  const [control, badge] = withCount(
    controlAttributes(label, look, { type: "button" }, base),
    look.count,
    look.count_label,
  )
  return wrapped(label, look.tooltip, outer, (tip) => (
    <button {...flat(merge(control, tip))}>{glyph(look.icon, badge, content ?? null)}</button>
  )) as Html
}

export function lcIconButtonLinkTo(
  props: IconButtonLinkToProps & { label: string; url: string },
  content?: Child,
): Html {
  const { label, url, ...given } = props
  const [look, attributes] = parse("icon_button", "lc_icon_button_link_to", given)
  const [outer, base] = outerAndControl(
    "icon_button",
    "lc_icon_button_link_to",
    look.tooltip,
    attributes,
    look.button_attributes,
  )
  const [control, badge] = withCount(
    controlAttributes(label, look, {}, base),
    look.count,
    look.count_label,
  )
  if (control.disabled)
    throw new TypeError("Links cannot be disabled; use lc_icon_button for a disabled control")
  return wrapped(label, look.tooltip, outer, (tip) =>
    linkTo(glyph(look.icon, badge, content ?? null), url, merge(control, tip)),
  ) as Html
}

export function lcIconButtonTo(
  props: IconButtonToProps & { label: string; url: string },
  content?: Child,
): Html {
  const { label, url, ...given } = props
  const [look, attributes] = parse("icon_button", "lc_icon_button_to", given)
  const [outer, base] = outerAndControl(
    "icon_button",
    "lc_icon_button_to",
    look.tooltip,
    attributes,
    look.button_attributes,
  )
  const [control, badge] = withCount(
    controlAttributes(label, look, {}, base),
    look.count,
    look.count_label,
  )
  return wrapped(label, look.tooltip, outer, (tip) =>
    formButton(glyph(look.icon, badge, content ?? null), url, {
      ...merge(control, tip),
      form: merge({ class: "lc-button-form" }, look.form_attributes),
    }),
  ) as Html
}
