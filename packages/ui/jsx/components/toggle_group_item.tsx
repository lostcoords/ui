/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes } from "../attributes.ts"
import type { LcToggleGroupItemProps } from "../generated/types.ts"
import { Html, h } from "../jsx.ts"
import { rootDefaults } from "../root.ts"
import { parse } from "../spec.ts"
import { toggleContent, toggleLink } from "./toggle.tsx"
import { type Group, ITEM_ARGUMENTS, itemIn, toId } from "./toggle_group.tsx"

/** An item's arguments follow its group's kind; one from another kind of group raises. */
export function LcToggleGroupItem({ children, label, ...props }: LcToggleGroupItemProps): Html {
  const [{ value, selected, checked, href, current, icon, iconOnly, inputAttributes }, rest] =
    parse("toggle_group_item", "LcToggleGroupItem", props)
  const item = (group: Group): Html => {
    const stray = Object.entries({ value, selected, checked, href, current })
      .filter(([, given]) => given != null)
      .map(([key]) => key)
      .filter((key) => !ITEM_ARGUMENTS[group.mode].includes(key))
    if (stray.length)
      throw new TypeError(
        `LcToggleGroupItem: ${stray.join(", ")} can't be used on an item of a ${group.mode} toggle group`,
      )
    if (group.mode === "links" && !href)
      throw new TypeError("LcToggleGroupItem: an item of a nav toggle group needs href")

    const content = toggleContent(label, icon, iconOnly, children, children !== undefined)
    const look =
      group.variant === "pills"
        ? rootDefaults("toggle", { size: group.size, iconOnly }).class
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
    if (itemValue == null) throw new TypeError("LcToggleGroupItem needs a value or a label")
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
  const alone = new Html("")
  // Alone it is read only if nothing makes it part of a group, so an item only a nav group takes raises there, not here.
  Object.defineProperty(alone, "value", {
    get: () => item({ mode: "buttons", variant: "segmented", selected: false }).value,
  })
  itemIn.set(alone, item)
  return alone
}
