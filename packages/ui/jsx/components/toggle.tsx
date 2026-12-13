/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, flat, lcClass, merge, normalizeAttributes } from "../attributes.ts"
import type { LcToggleProps, LcToggleToProps } from "../generated/types.ts"
import { type Child, Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { formButton, linkTo, toJson } from "../support.tsx"
import { type IconName, LcIcon } from "./icon.tsx"
import { outerAndControl, wrapped } from "./icon_button.tsx"

const blank = (value: unknown) => value == null || value === false || value === ""

/** The label, or an icon and the label: your own markup (an Html) stands where an icon would, hidden from assistive technology. */
export function toggleContent(
  label: Child,
  icon: unknown,
  iconOnly: unknown,
  children?: Child,
  hasChildren = false,
): Child {
  if (iconOnly && (blank(icon) || blank(label) || hasChildren))
    throw new TypeError("iconOnly needs an icon and a label, not children")
  const content = hasChildren ? children : label
  if (blank(icon)) return content
  const place = iconOnly ? null : "inline-start"
  const glyph =
    icon instanceof Html ? (
      <span {...attributes({ aria: { hidden: true }, data: { icon: place ?? "only" } })}>
        {icon}
      </span>
    ) : (
      <LcIcon name={icon as IconName} data-icon={place} />
    )
  return [glyph, iconOnly ? <span class="lc-sr-only">{label}</span> : content]
}

/** The link a toggle is with href:, or a toggle group item in a nav group. */
export function toggleLink(
  content: Child,
  href: string,
  current: unknown,
  defaults: Attrs,
  given: Attrs,
): Html {
  if (Object.hasOwn(given, "disabled"))
    throw new TypeError("A toggle link can't be disabled; render a button toggle instead")
  if (![true, false, null, undefined, "page"].includes(current as never))
    throw new TypeError(
      `Invalid current: ${JSON.stringify(current)}. Expected true, false, null or "page"`,
    )
  const aria = current === true ? "true" : current ? String(current) : null
  return linkTo(content, href, attributes(merge(defaults, { aria: { current: aria } }), given))
}

/** A chip that is on or off: a button that flips its own aria-pressed, or a link. */
export function LcToggle({ children, label, ...props }: LcToggleProps): Html {
  const [
    { pressed, variant, size, href, current, icon, iconOnly, tooltip, buttonAttributes },
    rest,
  ] = parse("toggle", "LcToggle", props)
  const [outer, own] = outerAndControl("toggle", "LcToggle", tooltip, rest, buttonAttributes)
  if (current != null && !href)
    throw new TypeError("LcToggle: current marks a link; a button toggle takes pressed")
  if (pressed && href)
    throw new TypeError("LcToggle: pressed marks a button; a link toggle takes current")

  const content = toggleContent(label, icon, iconOnly, children, children !== undefined)
  const defaults: Attrs = {
    class: lcClass("lc-toggle", variant, size, iconOnly ? "icon_only" : null),
    data: { slot: "toggle" },
  }
  return wrapped(label, tooltip, outer, (tip) => {
    const attrs = merge(own, tip)
    const aria = (normalizeAttributes(attrs).aria ?? {}) as Attrs
    if ("haspopup" in aria || "expanded" in aria)
      throw new TypeError(
        "LcToggle never opens anything; use LcSelectTrigger for a value or LcButton for an action",
      )
    if (href) return toggleLink(content, href as string, current, defaults, attrs)
    if ("pressed" in aria) {
      if (pressed) throw new TypeError("LcToggle: pass pressed or aria.pressed, not both")
    } else {
      defaults.aria = { pressed: Boolean(pressed) }
      defaults.data = { ...(defaults.data as Attrs), controller: "lc-toggle" }
    }
    return <button {...attributes(defaults, attrs, { type: "button" })}>{content}</button>
  }) as Html
}

/** A chip that is on or off on the server: a button_to whose press submits. The chip flips as the form submits and flips back if the request fails. */
export function LcToggleTo({ children, label, url, ...props }: LcToggleToProps): Html {
  const [
    { pressed, variant, size, icon, iconOnly, tooltip, formAttributes, buttonAttributes },
    rest,
  ] = parse("toggle", "LcToggleTo", props)
  const [outer, own] = outerAndControl("toggle", "LcToggleTo", tooltip, rest, buttonAttributes)
  if (blank(url)) throw new TypeError("LcToggleTo needs a url")
  if ("pressed" in ((normalizeAttributes(rest).aria ?? {}) as Attrs))
    throw new TypeError("LcToggleTo: pressed is the server's state; it sets aria-pressed itself")

  const content = toggleContent(label, icon, iconOnly, children, children !== undefined)
  const defaults: Attrs = {
    class: lcClass("lc-toggle", variant, size, iconOnly ? "icon_only" : null),
    aria: { pressed: Boolean(pressed) },
    data: { slot: "toggle" },
  }
  const flip = { ":scope > button": { "aria-pressed": String(!pressed) } }
  const form = merge({ class: "lc-button-form" }, formAttributes, {
    data: { lc_optimistic: toJson(flip) },
  })
  return wrapped(label, tooltip, outer, (tip) =>
    formButton(content, url, { ...merge(merge(defaults, own), tip), form }),
  ) as Html
}
