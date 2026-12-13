/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass } from "../attributes.ts"
import type { LcToggleGroupProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { toggleContent, toggleLink } from "./toggle.tsx"

export type Group = {
  mode: "links" | "radios" | "buttons"
  name?: unknown
  value?: string
  variant: string
  size?: unknown
  selection?: unknown
  selected: boolean
}

/** What its items render, and so which of their arguments apply. */
export const ITEM_ARGUMENTS = {
  links: ["href", "current"],
  radios: ["value", "checked"],
  buttons: ["value", "selected"],
}

/** How an item renders in a group (the key is the item as it reads on its own, a button of a lone item). */
export const itemIn = new WeakMap<Html, (group: Group) => Html>()

/** The group's items, rendered as the group's kind says; what the group holds besides them stays. */
const inGroup = (child: Child, group: Group): Child => {
  // Asked before instanceof, which reads the value an item alone raises for.
  const item = typeof child === "object" && child !== null ? itemIn.get(child as Html) : undefined
  if (item) return item(group)
  return Array.isArray(child) ? child.map((each) => inGroup(each, group)) : child
}

/** Rails' sanitize_to_id: a name or value as the part of an id. */
export const toId = (value: unknown) =>
  String(value)
    .replaceAll("]", "")
    .replace(/[^-a-zA-Z0-9:.]/g, "_")

/** One choice from a few options. The group decides what its items render: native radios with name, links with as nav, otherwise radio buttons whose selection lives in the lc-selection controller. */
export function LcToggleGroup({ children, ...props }: LcToggleGroupProps): Html {
  const [{ label, name, value, selection, as, variant, size, layout, columns, scroll }, rest] =
    parse("toggle_group", "LcToggleGroup", props)
  lcLabel(label, "label")
  if (variant === "segmented" && size !== "md")
    throw new TypeError("LcToggleGroup: size sizes pills; a segmented toggle group has one size")
  if (variant === "pills" && layout !== "inline")
    throw new TypeError("LcToggleGroup: layout shapes a segmented track; pills wrap")
  if (scroll === "narrow" && variant !== "pills")
    throw new TypeError(
      'LcToggleGroup: scroll "narrow" is for pills; a segmented group takes false or true',
    )
  if (as === "nav" && (name || value))
    throw new TypeError(
      "LcToggleGroup: a nav group marks its current link; it takes no name or value",
    )
  if ((layout === "grid") !== (columns != null))
    throw new TypeError('LcToggleGroup: layout "grid" needs columns, and only a grid takes them')
  if (layout === "grid" && scroll)
    throw new TypeError("LcToggleGroup: a grid wraps its items into rows; it doesn't scroll")
  if (selection === "app" && (as === "nav" || name))
    throw new TypeError(
      'LcToggleGroup: selection "app" leaves the choice to your controller; a nav or named group has its own (links, native radios)',
    )

  const mode = as === "nav" ? "links" : name ? "radios" : "buttons"
  const group: Group = {
    mode,
    name,
    value: value == null ? undefined : String(value),
    variant,
    size,
    selection,
    selected: false,
  }
  const items = inGroup(children, group)
  const classes = lcClass(
    "lc-toggle-group",
    variant,
    layout === "inline" ? null : layout,
    scroll === "narrow" ? "scroll_narrow" : scroll ? "scroll" : null,
  )
  // data-lc-selected: an item is chosen, so a segmented track draws its sliding fill.
  const defaults: Attrs = {
    class: classes,
    style: columns != null ? `--_lc-toggle-columns: ${columns}` : null,
    data: {
      slot: "toggle-group",
      lc_selected: group.selected && selection === "kit" ? "" : null,
    },
  }
  if (mode === "links")
    return <nav {...attributes(defaults, rest, { aria: { label } })}>{items}</nav>
  if (mode === "buttons" && selection === "kit")
    defaults.data = {
      ...(defaults.data as Attrs),
      controller: "lc-selection",
      lc_selection_value_value: value,
    }
  return <div {...attributes(defaults, rest, { role: "radiogroup", aria: { label } })}>{items}</div>
}
