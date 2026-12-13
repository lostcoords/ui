/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { type Attrs, attributes } from "../attributes.ts"
import type { DescriptionListItemPartProps, DescriptionListProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { captureContent } from "../support.tsx"

/** What the block of lc_description_list yields: `item({ term, detail }, content)` adds a row. */
export interface DescriptionListBuilder {
  item(props: DescriptionListItemPartProps, content?: Child): Html
  signatures: Record<string, string[]>
}

const builder: DescriptionListBuilder = {
  item({ term, detail, ...rest }, content) {
    return (
      <div {...attributes({ data: { slot: "description-list-item" } }, rest)}>
        <dt data-slot="description-list-term">{term}</dt>
        <dd data-slot="description-list-detail">{content ?? detail}</dd>
      </div>
    )
  },
  signatures: { item: ["term", "detail"] },
}

/** Terms and their details. */
export function lcDescriptionList(
  props: DescriptionListProps = {},
  content?: Child | ((builder: DescriptionListBuilder) => Child),
): Html {
  const [, rest] = parse("description_list", "lc_description_list", props)
  return (
    <dl {...attributes({ class: "lc-description-list", data: { slot: "description-list" } }, rest)}>
      {content === undefined ? null : captureContent(content, builder)}
    </dl>
  )
}
