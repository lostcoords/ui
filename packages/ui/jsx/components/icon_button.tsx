/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { type Attrs, flat, lcClass, merge, normalizeAttributes } from "../attributes.ts"
import { viaOptions } from "../generated/html.ts"
import { specs } from "../generated/specs.ts"
import type {
  LcIconButtonLinkToProps,
  LcIconButtonProps,
  LcIconButtonToProps,
} from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { isAttribute, parse } from "../spec.ts"
import { formButton, lcLabel, linkTo } from "../support.tsx"
import { glassClasses } from "./glass.tsx"
import { type IconName, LcIcon } from "./icon.tsx"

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

/** The classes alone, for a component whose control is an icon button with its own wiring. quiet stays out of the way until hovered, focused or open. */
export function iconButtonClasses(look: Attrs, quiet = false): string {
  const [{ size, iconSize, shape, variant, tone, elevated }] = parse(
    "icon_button",
    "LcIconButton",
    look,
  )
  if (elevated && variant === "glass")
    throw new TypeError(
      "LcIconButton: elevated lifts a button off what is behind it; a glass one already floats",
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
  const { size, iconSize, shape, variant, tone, elevated } = look
  const classes = iconButtonClasses({ size, iconSize, shape, variant, tone, elevated })
  const merged = merge(
    { ...defaults, class: classes, aria: { label }, data: { slot: "icon-button" } },
    attributes,
  )
  if (!filled(label) || !filled((merged.aria as Attrs | undefined)?.label))
    throw new TypeError("LcIconButton requires a nonblank accessible label")
  return merged
}

/** [outer, control]: the attributes of the outer element and of the button. With a tooltip the span around takes the attributes, so a prop only a button takes raises, naming buttonAttributes. */
export function outerAndControl(
  component: string,
  taker: string,
  tooltip: unknown,
  attributes: Attrs,
  buttonAttributes: Attrs,
): [Attrs, Attrs] {
  if (tooltip == null || tooltip === false) return [{}, merge(attributes, buttonAttributes)]
  const via = new Set<string>(
    (specs[component]?.takers[taker]?.element?.via ?? []).flatMap((name) => [
      ...(viaOptions[name as keyof typeof viaOptions] ?? []),
    ]),
  )
  const own: Attrs = {}
  const outer: Attrs = {}
  for (const [key, value] of Object.entries(normalizeAttributes(attributes)))
    (via.has(key) ? own : outer)[key] = value
  const stray = Object.keys(outer).filter((key) => !isAttribute(key, ["span"], []))
  if (stray.length)
    throw new TypeError(
      `${taker} with tooltip puts ${stray.join(", ")} on the span around the button; pass ${stray.length === 1 ? "it" : "them"} in buttonAttributes`,
    )
  return [outer, merge(own, buttonAttributes)]
}

/** [attributes with the description, the badge and its hidden description]: count draws the number on the corner, for the eye only. */
function withCount(attributes: Attrs, count: unknown, countLabel: unknown): [Attrs, Child] {
  if (typeof count === "number" && count < 0)
    throw new TypeError("LcIconButton: count is a whole number of 0 or more")
  if (countLabel && count == null)
    throw new TypeError("LcIconButton: countLabel describes count; pass a count")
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
  if (!name && content == null) throw new TypeError("LcIconButton needs an icon or children")
  return [content != null ? content : <LcIcon name={name as IconName} />, badge]
}

/** A button that is only an icon, named by label. class lands on its outer element; buttonAttributes always reach the button. */
export function LcIconButton({ children, label, ...given }: LcIconButtonProps): Html {
  const [look, attributes] = parse("icon_button", "LcIconButton", given)
  const [outer, base] = outerAndControl(
    "icon_button",
    "LcIconButton",
    look.tooltip,
    attributes,
    look.buttonAttributes,
  )
  const [control, badge] = withCount(
    controlAttributes(label, look, { type: "button" }, base),
    look.count,
    look.countLabel,
  )
  return wrapped(label, look.tooltip, outer, (tip) => (
    <button {...flat(merge(control, tip))}>{glyph(look.icon, badge, children ?? null)}</button>
  )) as Html
}

/** An icon button that is a link. */
export function LcIconButtonLinkTo({
  children,
  label,
  url,
  ...given
}: LcIconButtonLinkToProps): Html {
  const [look, attributes] = parse("icon_button", "LcIconButtonLinkTo", given)
  const [outer, base] = outerAndControl(
    "icon_button",
    "LcIconButtonLinkTo",
    look.tooltip,
    attributes,
    look.buttonAttributes,
  )
  const [control, badge] = withCount(
    controlAttributes(label, look, {}, base),
    look.count,
    look.countLabel,
  )
  if (control.disabled)
    throw new TypeError("Links cannot be disabled; use LcIconButton for a disabled control")
  return wrapped(label, look.tooltip, outer, (tip) =>
    linkTo(glyph(look.icon, badge, children ?? null), url, merge(control, tip)),
  ) as Html
}

/** An icon button in a form of its own, as Rails' button_to writes it. */
export function LcIconButtonTo({ children, label, url, ...given }: LcIconButtonToProps): Html {
  const [look, attributes] = parse("icon_button", "LcIconButtonTo", given)
  const [outer, base] = outerAndControl(
    "icon_button",
    "LcIconButtonTo",
    look.tooltip,
    attributes,
    look.buttonAttributes,
  )
  const [control, badge] = withCount(
    controlAttributes(label, look, {}, base),
    look.count,
    look.countLabel,
  )
  return wrapped(label, look.tooltip, outer, (tip) =>
    formButton(glyph(look.icon, badge, children ?? null), url, {
      ...merge(control, tip),
      form: merge({ class: "lc-button-form" }, look.formAttributes),
    }),
  ) as Html
}
