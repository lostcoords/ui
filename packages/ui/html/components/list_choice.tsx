/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, merge } from "../attributes.ts"
import type { ListChoiceProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel, present } from "../support.tsx"
import { lcIcon as iconComponent } from "./icon.tsx"
import { type Lazy, listLi, listWithin } from "./list_group.tsx"
import { listItemContent } from "./list_item.tsx"

/** A row that is one choice: a label around a hidden radio or checkbox. The row shows title, subtitle: and icon:, or the content, then a check while it is chosen. */
export function lcListChoice(props: ListChoiceProps, content?: Lazy): Html {
  const { title, ...given } = props as ListChoiceProps & { title?: Child }
  const [
    { name, value, checked, disabled, type, subtitle, icon, input_attributes: inputAttributes },
    rest,
  ] = parse("list_choice", "lc_list_choice", given)
  lcLabel(name, "name")
  if (value == null) throw new TypeError("a list choice needs value:")
  if (present(title as Child) && content != null)
    throw new TypeError("a list choice takes a title or a block, not both")
  if (!present(title as Child) && content == null)
    throw new TypeError("a list choice needs a title or a block")
  return listLi(rest, (row) => {
    const input = { type, name, value, checked, disabled, class: "lc-sr-only" }
    const body =
      content != null ? listWithin(false, content) : listItemContent(title as Child, subtitle, icon)
    return (
      <label
        {...attributes({ class: "lc-list-row lc-list-choice", data: { slot: "list-row" } }, row)}
      >
        <input {...attributes(input, inputAttributes)} />
        {body}
        {iconComponent({ name: "check", variant: "mini", data: { slot: "list-choice-check" } })}
      </label>
    )
  })
}
