/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, flat, lcClass, merge, normalizeAttributes } from "../attributes.ts"
import type { ToggleProps, ToggleToProps } from "../generated/types.ts"
import { type Child, Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { formButton, linkTo } from "../support.tsx"
import { lcIcon } from "./icon.tsx"
import { outerAndControl, wrapped } from "./icon_button.tsx"

type Lazy = Child | (() => Child)
const resolve = (content?: Lazy): Child => (typeof content === "function" ? content() : content)
const blank = (value: unknown) => value == null || value === false || value === ""

/** Rails' to_json: the characters HTML reads are escaped, so the JSON is safe in an attribute and a script. */
const HTML_UNSAFE = /[<>&\u2028\u2029]/g
const railsJson = (value: unknown): string =>
  JSON.stringify(value).replace(
    HTML_UNSAFE,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  )

/** The label, or an icon and the label: your own markup (an Html) stands where an icon would, hidden from assistive technology. */
export function toggleContent(
  label: Child,
  icon: unknown,
  iconOnly: unknown,
  block?: Child,
  hasBlock = false,
): Child {
  if (iconOnly && (blank(icon) || blank(label) || hasBlock))
    throw new TypeError("icon_only: true needs icon: and a label, not a block")
  const content = hasBlock ? block : label
  if (blank(icon)) return content
  const place = iconOnly ? null : "inline-start"
  const glyph =
    icon instanceof Html ? (
      <span {...attributes({ aria: { hidden: true }, data: { icon: place ?? "only" } })}>
        {icon}
      </span>
    ) : (
      lcIcon({ name: icon as string, data: { icon: place } })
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
    throw new TypeError("a link can't be disabled; render it as a button instead")
  if (![true, false, null, undefined, "page"].includes(current as never))
    throw new TypeError(
      `Invalid current: ${JSON.stringify(current)}. Expected true, false, nil or :page`,
    )
  const aria = current === true ? "true" : current ? String(current) : null
  return linkTo(content, href, attributes(merge(defaults, { aria: { current: aria } }), given))
}

/** A chip that is on or off: a button that flips its own aria-pressed, or a link. */
export function lcToggle(props: ToggleProps & { label?: Child } = {}, block?: Lazy): Html {
  const { label, ...given } = props
  const [
    {
      pressed,
      variant,
      size,
      href,
      current,
      icon,
      icon_only: iconOnly,
      tooltip,
      button_attributes: buttonAttributes,
    },
    rest,
  ] = parse("toggle", "lc_toggle", given)
  const [outer, own] = outerAndControl("toggle", "lc_toggle", tooltip, rest, buttonAttributes)
  if (current != null && !href)
    throw new TypeError("current: marks a link; a button toggle takes pressed:")
  if (pressed && href) throw new TypeError("pressed: marks a button; a link toggle takes current:")

  const content = toggleContent(label as Child, icon, iconOnly, resolve(block), block !== undefined)
  const defaults: Attrs = {
    class: lcClass("lc-toggle", variant, size, iconOnly ? "icon_only" : null),
    data: { slot: "toggle" },
  }
  return wrapped(label, tooltip, outer, (tip) => {
    const attrs = merge(own, tip)
    const aria = (normalizeAttributes(attrs).aria ?? {}) as Attrs
    if ("haspopup" in aria || "expanded" in aria)
      throw new TypeError(
        "a toggle never opens anything; use lc_select_trigger for a value or lc_button for an action",
      )
    if (href) return toggleLink(content, href as string, current, defaults, attrs)
    if ("pressed" in aria) {
      if (pressed) throw new TypeError("pass pressed: or aria: { pressed: }, not both")
    } else {
      defaults.aria = { pressed: Boolean(pressed) }
      defaults.data = { ...(defaults.data as Attrs), controller: "lc-toggle" }
    }
    return <button {...attributes(defaults, attrs, { type: "button" })}>{content}</button>
  }) as Html
}

/** A chip that is on or off on the server: a button_to whose press submits. The chip flips as the form submits and flips back if the request fails. */
export function lcToggleTo(
  props: Omit<ToggleToProps, "url"> & { label?: Child; url?: string } = {},
  block?: Lazy,
): Html {
  let { label, url, ...given } = props
  const [
    {
      pressed,
      variant,
      size,
      icon,
      icon_only: iconOnly,
      tooltip,
      form_attributes: formAttributes,
      button_attributes: buttonAttributes,
    },
    rest,
  ] = parse("toggle", "lc_toggle_to", given)
  const [outer, own] = outerAndControl("toggle", "lc_toggle_to", tooltip, rest, buttonAttributes)
  if (block !== undefined) [url, label] = [label as string, null]
  if (blank(url)) throw new TypeError("lc_toggle_to needs a URL")
  if ("pressed" in ((normalizeAttributes(rest).aria ?? {}) as Attrs))
    throw new TypeError("pressed: is the server's state; lc_toggle_to sets aria-pressed itself")

  const content = toggleContent(label as Child, icon, iconOnly, resolve(block), block !== undefined)
  const defaults: Attrs = {
    class: lcClass("lc-toggle", variant, size, iconOnly ? "icon_only" : null),
    aria: { pressed: Boolean(pressed) },
    data: { slot: "toggle" },
  }
  const flip = { ":scope > button": { "aria-pressed": String(!pressed) } }
  const form = merge({ class: "lc-button-form" }, formAttributes, {
    data: { lc_optimistic: railsJson(flip) },
  })
  return wrapped(label, tooltip, outer, (tip) =>
    formButton(content, url as string, { ...merge(merge(defaults, own), tip), form }),
  ) as Html
}
