/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass, merge } from "../attributes.ts"
import type { TableProps } from "../generated/types.ts"
import { type Child, Fragment, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { captureContent, formWith, hiddenFieldTag, lcLabel, parameterize } from "../support.tsx"
import { locale, t } from "../translate.ts"
import { lcButton } from "./button.tsx"
import { lcCheckbox } from "./checkbox.tsx"
import { glassClasses } from "./glass.tsx"
import { lcIcon } from "./icon.tsx"
import { lcIconButton } from "./icon_button.tsx"

/** What a sort link needs of the request, which the host's own holds: the page's path and its query. */
export type TableRequest = { path: string; query?: Record<string, string> }

/** Rails' to_query: the pairs sorted by key, escaped. */
const toQuery = (pairs: Record<string, string>): string =>
  Object.entries(pairs)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) =>
      `${encodeURIComponent(key)}=${encodeURIComponent(value)}`.replaceAll("%20", "+"),
    )
    .join("&")

const delimited = (count: number): string => new Intl.NumberFormat(locale()).format(count)

/** The builder lc_table yields: sort headers, and the checkboxes and bar of row selection. */
export class TableBuilder {
  readonly signatures = { sort: ["label", "key"], select: ["value"], actions: ["url"] }
  checked = 0
  selectable = false
  matching: number | null = null
  matchingName: unknown = null
  renderedActions: Html | null = null
  private actionsOn = false
  private rows = false

  constructor(
    readonly id: string,
    private readonly sortParam: string,
    private readonly directionParam: string,
    private readonly pageParam: string | null,
    private readonly selectName: string,
    private readonly request: TableRequest,
  ) {}

  /** The id of the bar's form, which the rows' checkboxes name; null without actions. */
  get actionsForm(): string | null {
    return this.actionsOn ? `${this.id}-actions` : null
  }

  /** A column header that links to the page sorted by key. */
  sort = (props: Attrs & { label?: Child; key?: string }): Html => {
    const { label, key, ...given } = props
    const [{ default: initial, first, direction: only }, rest] = parse("table", "sort", given)
    lcLabel(label, "label")
    const query = this.request.query ?? {}
    const sorted = query[this.sortParam]
    const current =
      sorted && sorted === String(key)
        ? (only ?? (query[this.directionParam] === "desc" ? "desc" : "asc"))
        : sorted
          ? null
          : (initial ?? null)
    const following =
      only ?? ({ asc: "desc", desc: "asc" } as Record<string, string>)[String(current)] ?? first
    const params = Object.fromEntries(
      Object.entries(query).filter(([name]) => name !== this.pageParam),
    )
    const href = `${this.request.path}?${toQuery({ ...params, [this.sortParam]: String(key), [this.directionParam]: String(following) })}`
    const arrow =
      ({ asc: "arrow-up", desc: "arrow-down" } as Record<string, string>)[String(current)] ??
      "chevron-up-down"
    const ariaSort = ({ asc: "ascending", desc: "descending" } as Record<string, string>)[
      String(current)
    ]
    return (
      <th {...attributes({ scope: "col", aria: { sort: ariaSort } }, rest)}>
        <a href={href} data-slot="table-sort">
          <span>{label}</span>
          {lcIcon({ name: arrow, variant: "micro" })}
        </a>
      </th>
    )
  }

  /** The header cell whose checkbox selects every row that shows. */
  select_all = (props: Attrs = {}): Html => {
    const [{ matching, matching_name: matchingName }, rest] = parse("table", "select_all", props)
    if (matching != null && matching < 0)
      throw new TypeError("matching: is a count of rows, 0 or more")
    this.matching = matching ?? null
    this.matchingName = matchingName
    this.selectable = true
    return (
      <th {...attributes({ scope: "col", data: { slot: "table-select" } }, rest)}>
        {lcCheckbox({ label: null, aria: { label: t("lostcoords.ui.table.select_all") } } as never)}
      </th>
    )
  }

  /** The cell with a row's checkbox. */
  select = (props: Attrs & { value?: unknown }): Html => {
    const { value, ...given } = props
    const [{ label, checked }, rest] = parse("table", "select", given)
    lcLabel(label, "label")
    this.selectable = true
    this.rows = true
    if (checked) this.checked += 1
    const box = {
      label: null,
      name: this.selectName,
      value,
      checked,
      unchecked_value: null,
      form: this.actionsForm,
      aria: { label: t("lostcoords.ui.table.select", { label }) },
    }
    return (
      <td {...attributes({ data: { slot: "table-select" } }, rest)}>{lcCheckbox(box as never)}</td>
    )
  }

  /** The bar's form, which every row's checkbox belongs to. Call it before the rows; it renders nothing where it is called. */
  actions = (
    props: Attrs & { url?: string; authenticity_token?: string },
    content?: Child | (() => Child),
  ): null => {
    const { url, authenticity_token: token, ...given } = props
    if (content === undefined)
      throw new TypeError("table actions need a block with the submit buttons")
    if (this.rows)
      throw new TypeError("call table.actions before the rows: each row's checkbox names its form")
    this.selectable = true
    this.actionsOn = true
    this.renderedActions = formWith(
      {
        url: String(url),
        authenticity_token: token,
        ...merge({ id: `${this.id}-actions`, data: { slot: "table-actions" } }, given),
      },
      captureContent(content as Child, undefined as never),
    )
    return null
  }
}

/**
 * A table in a region that scrolls sideways when the table is wider than its container. The sort
 * links read the page's path and query from request, which the host's own request holds.
 */
export function lcTable(
  props: TableProps,
  content?: Child | ((builder: TableBuilder) => Child),
  request: TableRequest = { path: "/" },
): Html {
  const [
    {
      label,
      scroll,
      variant,
      padding,
      table_attributes: given,
      sort_param: sortParam,
      direction_param: directionParam,
      page_param: pageParam,
      select_name: selectName,
    },
    rest,
  ] = parse("table", "lc_table", props)
  const attrs = merge({}, rest)
  const tableAttributes = merge(
    {
      class: lcClass("lc-table", padding === "md" ? null : `padding-${padding}`),
      data: { slot: "table" },
    },
    given,
  )
  const aria = (attrs.aria ?? {}) as Attrs
  const labelledby = scroll ? aria.labelledby : null
  if (scroll) delete aria.labelledby
  if (scroll && !label && !labelledby)
    throw new TypeError("a scrolling table needs label: or aria: { labelledby: }")
  if (!scroll && variant === "framed")
    throw new TypeError("variant: :framed frames the scrolling region; scroll: false has none")

  const id = String(
    attrs.id ??
      tableAttributes.id ??
      (label ? parameterize(String(label)) || null : null) ??
      labelledby ??
      "",
  )
  const builder = new TableBuilder(
    id,
    sortParam,
    directionParam,
    pageParam ?? null,
    selectName,
    request,
  )
  const body = captureContent(content as Child, builder)
  if (builder.selectable && !id)
    throw new TypeError(
      "a table with row selection needs label: or id:, which its bar's ids start from",
    )

  const outer = builder.selectable ? {} : attrs
  const withLabel = scroll ? tableAttributes : merge(tableAttributes, { aria: { label } })
  let table: Html = scroll ? (
    <table {...attributes(withLabel)}>{body}</table>
  ) : (
    <table {...attributes(withLabel, outer)}>{body}</table>
  )
  if (scroll)
    table = (
      <div
        {...attributes(
          {
            class: lcClass("lc-table-scroll", variant === "framed" ? "framed" : null),
            role: "region",
            tabindex: 0,
            aria: { label, labelledby },
            data: { slot: "table-scroll" },
          },
          outer,
        )}
      >
        {table}
      </div>
    )
  return builder.selectable ? selection(table, builder, attrs) : table
}

/** The table with the bar its selection shows and the polite status that reads the count out. */
function selection(table: Html, builder: TableBuilder, given: Attrs): Html {
  const [one, other] = ["one", "other"].map((form) =>
    t(`lostcoords.ui.table.selected.${form}`, { count: "%{count}" }),
  )
  const count = builder.checked
  const matching = builder.matching
  const bar = (
    <div
      {...attributes({
        hidden: count === 0,
        role: "group",
        class: `lc-table-bar ${glassClasses("bar")}`,
        aria: { labelledby: `${builder.id}-count` },
        data: { slot: "table-bar" },
      })}
    >
      <span id={`${builder.id}-count`} data-slot="table-count">
        {t("lostcoords.ui.table.selected", { count })}
      </span>
      {matching == null
        ? null
        : [
            lcButton(
              {
                variant: "ghost",
                size: "sm",
                hidden: true,
                aria: { pressed: false },
                data: { slot: "table-matching" },
              },
              t("lostcoords.ui.table.matching", { count: delimited(matching) }),
            ),
            hiddenFieldTag(String(builder.matchingName), true, {
              id: null,
              disabled: true,
              form: builder.actionsForm,
              data: { slot: "table-matching-field" },
            }),
          ]}
      {builder.renderedActions}
      {lcIconButton({
        label: t("lostcoords.ui.table.clear"),
        icon: "x-mark",
        size: "sm",
        data: { slot: "table-clear" },
      })}
    </div>
  )
  const status = <span class="lc-sr-only" role="status" data-slot="table-status"></span>
  const all =
    matching == null ? null : t("lostcoords.ui.table.all_selected", { count: delimited(matching) })
  return (
    <div
      {...attributes({ data: { slot: "table-selection" } }, given, {
        data: {
          controller: "lc-table",
          lc_table_one: one,
          lc_table_other: other,
          lc_table_all: all,
          lc_table_matching: matching,
        },
      })}
    >
      {table}
      {bar}
      {status}
    </div>
  )
}
