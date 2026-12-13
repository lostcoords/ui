/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes } from "../attributes.ts"
import type { LcDescriptionListItemProps, LcDescriptionListProps } from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { collect, part, scoped } from "../support.tsx"

/** What LcDescriptionList collects: `<LcDescriptionList.Item term="...">detail</LcDescriptionList.Item>` adds a row. */
const descriptionListParts = {
  Item: ({ children, term, ...props }: LcDescriptionListItemProps): Html => {
    const [, rest] = parse("description_list", "Item", props)
    return (
      <div {...attributes({ data: { slot: "description-list-item" } }, rest)}>
        <dt data-slot="description-list-term">{term}</dt>
        <dd data-slot="description-list-detail">{children}</dd>
      </div>
    )
  },
}

/** Terms and their details, written as `<LcDescriptionList.Item>` parts. */
function DescriptionList({ children, ...props }: LcDescriptionListProps): Html {
  const [, rest] = parse("description_list", "LcDescriptionList", props)
  return (
    <dl {...attributes({ class: "lc-description-list", data: { slot: "description-list" } }, rest)}>
      {children === undefined
        ? null
        : collect(children, "LcDescriptionList", descriptionListParts).all}
    </dl>
  )
}

export const LcDescriptionList = Object.assign(scoped(DescriptionList), {
  Item: part<LcDescriptionListItemProps>("LcDescriptionList", "Item"),
})
