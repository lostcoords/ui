/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes } from "../attributes.ts"
import type { LcListChoiceProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { pieceAttrs, rootAttrs } from "../root.ts"
import { parse } from "../spec.ts"
import { lcLabel, present } from "../support.tsx"
import { LcIcon } from "./icon.tsx"
import { listLi } from "./list_group.tsx"
import { listItemContent } from "./list_item.tsx"

/** A row that is one choice: a label around a hidden radio or checkbox. The row shows title, subtitle and icon, or the children, then a check while it is chosen. */
export function LcListChoice({ children, title, ...props }: LcListChoiceProps): Html {
  const [options, rest] = parse("list_choice", "LcListChoice", props)
  const { name, value, checked, disabled, type, subtitle, icon } = options
  lcLabel(name, "name")
  if (value == null) throw new TypeError("LcListChoice needs a value")
  if (present(title) && children != null)
    throw new TypeError("LcListChoice takes a title or children, not both")
  if (!present(title) && children == null)
    throw new TypeError("LcListChoice needs a title or children")
  return listLi(rest, (row) => {
    const body = children != null ? children : listItemContent(title, subtitle, icon)
    return (
      <label {...rootAttrs("list_row", {}, row, { class: "lc-list-choice" })}>
        <input
          {...pieceAttrs("list_choice", "input", options, null, {
            type,
            name,
            value,
            checked,
            disabled,
            class: "lc-sr-only",
          })}
        />
        {body}
        <LcIcon name="check" variant="mini" data-slot="list-choice-check" />
      </label>
    )
  })
}
