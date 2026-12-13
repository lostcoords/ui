/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass } from "../attributes.ts"
import type { ToggleGroupItemProps, ToggleGroupProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel } from "../support.tsx"
import { toggleContent, toggleLink } from "./toggle.tsx"

type Lazy = Child | (() => Child)
type Group = {
  mode: "links" | "radios" | "buttons"
  name?: unknown
  value?: string
  variant: string
  size?: unknown
  selection?: unknown
  selected: boolean
}

/** What its items render, and so which of their arguments apply. */
const ITEM_ARGUMENTS = {
  links: ["href", "current"],
  radios: ["value", "checked"],
  buttons: ["value", "selected"],
}

// Items read the enclosing group, so a nested group restores the outer one.
let enclosing: Group | null = null

/** Rails' sanitize_to_id: a name or value as the part of an id. */
const toId = (value: unknown) =>
  String(value)
    .replaceAll("]", "")
    .replace(/[^-a-zA-Z0-9:.]/g, "_")

/** One choice from a few options. The group decides what its items render: native radios with name:, links with as: nav, otherwise radio buttons whose selection lives in the lc-selection controller. */
export function lcToggleGroup(props: ToggleGroupProps, content?: Lazy): Html {
  const [{ label, name, value, selection, as, variant, size, layout, columns, scroll }, rest] =
    parse("toggle_group", "lc_toggle_group", props)
  lcLabel(label, "label")
  if (variant === "segmented" && size !== "md")
    throw new TypeError("size: sizes pills; a segmented toggle group has one size")
  if (variant === "pills" && layout !== "inline")
    throw new TypeError("layout: shapes a segmented track; pills wrap")
  if (scroll === "narrow" && variant !== "pills")
    throw new TypeError("Invalid scroll: :narrow. Expected one of: false, true")
  if (as === "nav" && (name || value))
    throw new TypeError("a nav toggle group marks its current link; it takes no name: or value:")
  if ((layout === "grid") !== (columns != null))
    throw new TypeError("layout: :grid needs columns:, and only a grid takes them")
  if (layout === "grid" && scroll)
    throw new TypeError("a grid wraps its items into rows; it doesn't scroll")
  if (selection === "app" && (as === "nav" || name))
    throw new TypeError(
      "selection: :app leaves the choice to your controller; a nav or named group has its own (links, native radios)",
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
  const previous = enclosing
  enclosing = group
  let items: Child
  try {
    items = typeof content === "function" ? content() : content
  } finally {
    enclosing = previous
  }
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

/** An item's arguments follow its group's kind; one from another kind of group raises. */
export function lcToggleGroupItem(
  props: ToggleGroupItemProps & { label?: Child },
  block?: Lazy,
): Html {
  const { label, ...given } = props
  const [
    {
      value,
      selected,
      checked,
      href,
      current,
      icon,
      icon_only: iconOnly,
      input_attributes: inputAttributes,
    },
    rest,
  ] = parse("toggle_group_item", "lc_toggle_group_item", given)
  const group: Group = enclosing ?? { mode: "buttons", variant: "segmented", selected: false }
  const stray = Object.entries({ value, selected, checked, href, current })
    .filter(([, given]) => given != null)
    .map(([key]) => key)
    .filter((key) => !ITEM_ARGUMENTS[group.mode].includes(key))
  if (stray.length)
    throw new TypeError(
      `${stray.join(", ")} can't be used on an item of a ${group.mode} toggle group`,
    )
  if (group.mode === "links" && !href)
    throw new TypeError("an item of a nav toggle group needs href:")

  const content = toggleContent(
    label as Child,
    icon,
    iconOnly,
    typeof block === "function" ? block() : block,
    block !== undefined,
  )
  const look =
    group.variant === "pills"
      ? lcClass("lc-toggle", "filled", group.size, iconOnly ? "icon_only" : null)
      : null
  const defaults: Attrs = {
    class: look,
    data: { slot: "toggle-group-item", icon_only: iconOnly && !look ? true : null },
  }
  if (group.mode === "links") {
    group.selected ||= current === true || (typeof current === "string" && current !== "")
    return toggleLink(content, href as string, current, defaults, rest)
  }

  const itemValue = value ?? label
  if (itemValue == null) throw new TypeError("a toggle group item needs a value: or a label")
  if (group.mode === "radios") {
    const isChecked = checked ?? group.value === String(itemValue)
    group.selected ||= Boolean(isChecked)
    const input: Attrs = { ...inputAttributes }
    const attrs: Attrs = { ...rest }
    if (Object.hasOwn(attrs, "disabled")) {
      input.disabled = attrs.disabled
      delete attrs.disabled
    }
    return (
      <label {...attributes(defaults, attrs)}>
        <input
          {...attributes(
            {
              type: "radio",
              name: group.name,
              id: `${toId(group.name)}_${toId(itemValue)}`,
              value: itemValue,
              checked: isChecked ? true : null,
            },
            { class: "lc-sr-only" },
            input,
          )}
        />
        {content}
      </label>
    )
  }

  const isSelected = selected ?? group.value === String(itemValue)
  group.selected ||= Boolean(isSelected)
  return (
    <button
      {...attributes({ ...defaults, aria: { checked: isSelected || false } }, rest, {
        type: "button",
        role: "radio",
        data: { value: itemValue },
      })}
    >
      {content}
    </button>
  )
}
