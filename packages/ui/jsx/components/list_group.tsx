/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass, merge } from "../attributes.ts"
import type { LcListGroupProps } from "../generated/types.ts"
import { type Child, Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** A row's HTML as the <li> a group makes of it (the row's own HTML is the key's). */
const inItem = new WeakMap<Html, Html>()

/** A row directly in a group is a list item; hidden moves to the <li>, so a hidden row leaves no gap. */
export function listLi(attrs: Attrs, row: (attributes: Attrs) => Html): Html {
  const normalized = merge({}, attrs)
  const { hidden, ...rest } = normalized
  const alone = new Html(row(normalized).value)
  inItem.set(alone, <li {...(hidden ? { hidden: "hidden" } : {})}>{row(rest)}</li>)
  return alone
}

/** The rows a group holds directly, each in its <li>; what a row holds is its own. */
const inList = (child: Child): Child =>
  child instanceof Html
    ? (inItem.get(child) ?? child)
    : Array.isArray(child)
      ? child.map(inList)
      : child

/** Rows as in iOS settings: each row is its own card-coloured panel, a hairline apart. */
export function LcListGroup({ children, ...props }: LcListGroupProps): Html {
  const [{ variant }, rest] = parse("list_group", "LcListGroup", props)
  if ("role" in rest)
    throw new TypeError(
      "LcListGroup is a list; put role on an element around it, such as a radiogroup",
    )
  const defaults = {
    class: lcClass("lc-list-group", variant === "grouped" ? null : variant),
    role: "list",
    data: { slot: "list-group" },
  }
  return <ul {...attributes(defaults, rest)}>{inList(children)}</ul>
}
