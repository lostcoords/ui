/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass, merge } from "../attributes.ts"
import type {
  LcReorderHandleProps,
  LcReorderItemProps,
  LcReorderProps,
} from "../generated/types.ts"
import { type Child, Fragment, type Html, h, nothing, raw, render } from "../jsx.ts"
import { parse } from "../spec.ts"
import { collect, formWith, hiddenFieldTag, lcLabel, part, scoped } from "../support.tsx"
import { t } from "../translate.ts"
import { LcIconButton } from "./icon_button.tsx"
import { LcListItem } from "./list_item.tsx"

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

const HANDLE = /<!--lc-reorder-handle:(\d+)-->/g

/** What LcReorder collects: each Item is recorded, and the rows are drawn after the children ran. */
class ReorderBuilder {
  readonly items: Item[] = []
  private handles = 0
  private readonly given: Attrs[] = []

  constructor(private readonly instructions: string) {}

  Item = ({ children, title, ...props }: LcReorderItemProps): Html => {
    const [{ value, subtitle, icon, draggable }, rest] = parse("reorder", "Item", props)
    lcLabel(title, "title")
    let row = false
    let body: Child = children
    if (children !== undefined) {
      const text = render(children)
      const found = [...text.matchAll(HANDLE)]
      if (found.length > 1) throw new TypeError("LcReorder: Handle goes inside an Item, once")
      row = found.length === 1
      body = row
        ? raw(
            text.replace(HANDLE, (_, index) =>
              render(this.handleFor(title, this.given[Number(index)])),
            ),
          )
        : children
    }
    this.items.push({
      title,
      value,
      subtitle,
      icon,
      draggable,
      content: body,
      row,
      attributes: rest,
    })
    return nothing
  }

  /** The item's handle, where a row of the caller's own puts it: its Item swaps this mark for the button, once. */
  Handle = (props: LcReorderHandleProps): Html => {
    this.given.push(props as Attrs)
    return raw(`<!--lc-reorder-handle:${this.given.length - 1}-->`)
  }

  /** The button that drags or picks up an item, named by its title. The first is the list's one Tab stop. */
  handleFor(title: Child, given: Attrs = {}): Html {
    const first = this.handles === 0
    this.handles += 1
    return (
      <LcIconButton
        label={t("lostcoords.ui.reorder.handle", { item: title })}
        icon="bars-2"
        size="sm"
        {...merge(
          {
            tabindex: first ? 0 : -1,
            aria: { describedby: this.instructions },
            data: { slot: "reorder-handle" },
          },
          given,
        )}
      />
    )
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
  const listItem = (
    <LcListItem title={item.title} subtitle={item.subtitle as Child} icon={item.icon as never}>
      {item.content}
      {handle}
    </LcListItem>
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
 * A list a person puts in order. The order is the rows' hidden fields (name) in the form around
 * the list; url sends it from a form of the list's own, to which formAttributes may add
 * authenticityToken (the CSRF token the host's request holds).
 */
function Reorder({ children, ...props }: LcReorderProps): Html {
  const [
    { id, label, name, submit, url, method, formAttributes, variant, orientation, drag },
    rest,
  ] = parse("reorder", "LcReorder", props)
  lcLabel(id, "id")
  lcLabel(label, "label")
  if (url && !name) throw new TypeError("LcReorder: url sends the rows' hidden fields; give name")

  const instructions = `${id}-instructions`
  const form = url ? `${id}-form` : null
  const list = new ReorderBuilder(instructions)
  const { content } = collect(children, "LcReorder", { Item: list.Item, Handle: list.Handle })
  if (HANDLE.test(render(content)))
    throw new TypeError("LcReorder: Handle goes inside an Item, once")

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
  const { authenticityToken: token, ...formRest } = formAttributes as Attrs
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
              authenticityToken: token as string,
              ...merge({ id: form, hidden: true, data: { slot: "reorder-form" } }, formRest),
            },
            "",
          )
        : null}
    </div>
  )
}

export const LcReorder = Object.assign(scoped(Reorder), {
  Item: part<LcReorderItemProps>("LcReorder", "Item"),
  Handle: part<LcReorderHandleProps>("LcReorder", "Handle"),
})
