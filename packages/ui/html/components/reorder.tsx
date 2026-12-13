/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass, merge } from "../attributes.ts"
import type {
  ReorderHandlePartProps,
  ReorderItemPartProps,
  ReorderProps,
} from "../generated/types.ts"
import { type Child, Fragment, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { captureContent, formWith, hiddenFieldTag, lcLabel } from "../support.tsx"
import { t } from "../translate.ts"
import { lcIconButton } from "./icon_button.tsx"
import { lcListItem } from "./list_item.tsx"

type Item = {
  title: Child
  value: unknown
  subtitle: unknown
  icon: unknown
  draggable: unknown
  content: Child
  row: boolean
  attributes: Attrs
}

/** The builder lc_reorder yields: each item is recorded, and the rows are drawn after the content ran. */
export class ReorderBuilder {
  readonly items: Item[] = []
  readonly signatures = { item: ["title"] }
  private handles = 0
  private title: Child = null
  private placed = false

  constructor(private readonly instructions: string) {}

  item = (
    props: ReorderItemPartProps,
    content?: Child | ((builder: ReorderBuilder) => Child),
  ): null => {
    const { title, ...given } = props
    const [{ value, subtitle, icon, draggable }, rest] = parse("reorder", "item", given)
    lcLabel(title, "title")
    this.title = title as Child
    this.placed = false
    try {
      const body = content === undefined ? undefined : captureContent(content, this)
      this.items.push({
        title: title as Child,
        value,
        subtitle,
        icon,
        draggable,
        content: body,
        row: this.placed,
        attributes: rest,
      })
    } finally {
      this.title = null
    }
    return null
  }

  /** The item's handle, where a row of the caller's own puts it: call it inside an item's block. */
  handle = (attributes: ReorderHandlePartProps = {}): Html => {
    if (this.title === null || this.placed)
      throw new TypeError("list.handle goes inside a list.item block, once")
    this.placed = true
    return this.handleFor(this.title, attributes)
  }

  /** The button that drags or picks up an item, named by its title. The first is the list's one Tab stop. */
  handleFor(title: Child, given: Attrs = {}): Html {
    const first = this.handles === 0
    this.handles += 1
    return lcIconButton({
      label: t("lostcoords.ui.reorder.handle", { item: title }),
      icon: "bars-2",
      size: "sm",
      ...merge(
        {
          tabindex: first ? 0 : -1,
          aria: { describedby: this.instructions },
          data: { slot: "reorder-handle" },
        },
        given,
      ),
    })
  }
}

/** The row inside an item: the caller's own, a chip along a line, or a list row with the handle at its end. */
function row(
  list: ReorderBuilder,
  item: Item,
  horizontal: boolean,
  plain: boolean,
  value: Html | null,
): Child {
  if (item.row) {
    const content =
      horizontal || plain ? (
        item.content
      ) : (
        <div class="lc-list-row" data-slot="list-row">
          {item.content}
        </div>
      )
    return [content, value]
  }
  const handle = list.handleFor(item.title)
  if (horizontal)
    return [
      <div data-slot="reorder-chip">
        {handle}
        <span data-slot="list-item-title">{item.title}</span>
        {item.content}
      </div>,
      value,
    ]
  const listItem = lcListItem(
    { title: item.title, subtitle: item.subtitle, icon: item.icon } as never,
    [item.content, handle],
  )
  if (plain) return [listItem, value]
  return (
    <div class="lc-list-row lc-list-row--padding-none" data-slot="list-row">
      {listItem}
      {value}
    </div>
  )
}

/**
 * A list a person puts in order. The order is the rows' hidden fields (name:) in the form around
 * the list; url: sends it from a form of the list's own, to which form_attributes may add
 * authenticity_token: (the CSRF token the host's request holds).
 */
export function lcReorder(
  props: ReorderProps,
  content?: Child | ((builder: ReorderBuilder) => Child),
): Html {
  const [
    {
      id,
      label,
      name,
      submit,
      url,
      method,
      form_attributes: formAttributes,
      variant,
      orientation,
      drag,
    },
    rest,
  ] = parse("reorder", "lc_reorder", props)
  lcLabel(id, "id")
  lcLabel(label, "label")
  if (url && !name) throw new TypeError("url: sends the rows' hidden fields; give name:")

  const instructions = `${id}-instructions`
  const form = url ? `${id}-form` : null
  const list = new ReorderBuilder(instructions)
  captureContent(content, list)

  const horizontal = orientation === "horizontal"
  const plain = variant === "plain"
  const messages = Object.fromEntries(
    ["picked", "moved", "dropped", "cancelled"].map((key) => [
      `lc_reorder_${key}`,
      t(`lostcoords.ui.reorder.${key}`, {
        item: "%{item}",
        position: "%{position}",
        count: "%{count}",
      }),
    ]),
  )
  const items = list.items.map((item) => {
    const value = name
      ? hiddenFieldTag(String(name), item.value, {
          id: null,
          form,
          data: { slot: "reorder-value" },
        })
      : null
    return (
      <li
        {...attributes(
          {
            data: {
              slot: "reorder-item",
              lc_reorder_title: item.title,
              fixed: item.draggable === false ? true : null,
            },
          },
          item.attributes,
        )}
      >
        {row(list, item, horizontal, plain, value)}
      </li>
    )
  })
  const { authenticity_token: token, ...formRest } = formAttributes as Attrs
  return (
    <div
      {...attributes(
        {
          id,
          class: lcClass("lc-reorder", horizontal ? "horizontal" : null, plain ? "plain" : null),
          data: {
            slot: "reorder",
            controller: "lc-reorder",
            lc_reorder_submit: submit || url ? true : null,
            lc_reorder_orientation: horizontal ? orientation : null,
            lc_reorder_drag: drag === "row" ? drag : null,
            ...messages,
          },
        },
        rest,
      )}
    >
      <ul
        {...attributes({
          class: horizontal || plain ? null : "lc-list-group",
          role: "list",
          aria: { label },
          data: { slot: "reorder-list" },
        })}
      >
        {items}
      </ul>
      <p id={instructions} hidden="hidden" data-slot="reorder-instructions">
        {t("lostcoords.ui.reorder.instructions")}
      </p>
      <span class="lc-sr-only" role="status" aria-atomic="true" data-slot="reorder-status"></span>
      {url
        ? formWith(
            {
              url: String(url),
              method: method as string,
              authenticity_token: token as string,
              ...merge({ id: form, hidden: true, data: { slot: "reorder-form" } }, formRest),
            },
            "",
          )
        : null}
    </div>
  )
}
