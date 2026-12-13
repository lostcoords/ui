/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass, merge } from "../attributes.ts"
import type { ListGroupProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** Content as a value, or as a function that runs where the list state is set (a row inside a group reads as an item). */
export type Lazy = Child | (() => Child)

let inGroup = false

/** Runs content with the rows-in-a-group flag set to group: rows directly in a lc_list_group read, a row's own content does not. */
export function listWithin(group: boolean, content?: Lazy): Child {
  const previous = inGroup
  inGroup = group
  try {
    return typeof content === "function" ? content() : content
  } finally {
    inGroup = previous
  }
}

/** A row directly in a group is a list item; hidden moves to the <li>, so a hidden row leaves no gap. */
export function listLi(attrs: Attrs, row: (attributes: Attrs) => Html): Html {
  const normalized = merge({}, attrs)
  if (!inGroup) return row(normalized)
  const { hidden, ...rest } = normalized
  return <li {...(hidden ? { hidden: "hidden" } : {})}>{row(rest)}</li>
}

/** Rows as in iOS settings: each row is its own card-coloured panel, a hairline apart. */
export function lcListGroup(props: ListGroupProps = {}, content?: Lazy): Html {
  const [{ variant }, rest] = parse("list_group", "lc_list_group", props)
  if ("role" in rest)
    throw new TypeError(
      "a list group is a list; put role: on an element around it, such as a radiogroup",
    )
  const rows = listWithin(true, content)
  const defaults = {
    class: lcClass("lc-list-group", variant === "grouped" ? null : variant),
    role: "list",
    data: { slot: "list-group" },
  }
  return <ul {...attributes(defaults, rest)}>{rows}</ul>
}
