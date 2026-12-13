/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass, merge } from "../attributes.ts"
import type {
  LcTableActionsProps,
  LcTableProps,
  LcTableSelectAllProps,
  LcTableSelectProps,
  LcTableSortProps,
} from "../generated/types.ts"
import { type Host, hostOf, type Query } from "../host.ts"
import { type Child, Fragment, type Html, h, nothing, raw, render } from "../jsx.ts"
import { parse } from "../spec.ts"
import { formWith, hiddenFieldTag, lcLabel, parameterize, scoped } from "../support.tsx"
import { locale, t } from "../translate.ts"
import { LcButton } from "./button.tsx"
import { LcCheckbox } from "./checkbox.tsx"
import { glassClasses } from "./glass.tsx"
import { type IconName, LcIcon } from "./icon.tsx"
import { LcIconButton } from "./icon_button.tsx"

/** Rails' to_query: the pairs sorted by key, escaped. */
const toQuery = (pairs: Query): string =>
  Object.entries(pairs)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .flatMap(([key, value]) =>
      [value]
        .flat()
        .map((one) =>
          `${encodeURIComponent(key)}=${encodeURIComponent(one)}`.replaceAll("%20", "+"),
        ),
    )
    .join("&")

/** One value of a name that may repeat: the last, as a server reading a single value does. */
const lastOf = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value.at(-1) : value

const delimited = (count: number): string => new Intl.NumberFormat(locale()).format(count)

/**
 * The parts of a table sit inside its own markup (`<tr><LcTable.Sort />`), and an element renders its
 * children as it is written, so a part leaves a numbered mark that LcTable swaps, in the order they were
 * written, for what its builder draws.
 */
const MARK = /<!--lc-table:(\d+)-->/g
const deferred = new Map<
  number,
  { name: "Sort" | "SelectAll" | "Select" | "Actions"; props: unknown }
>()
let marks = 0
const defer =
  <Props,>(name: "Sort" | "SelectAll" | "Select" | "Actions") =>
  (props: Props): Html => {
    marks += 1
    deferred.set(marks, { name, props })
    return raw(`<!--lc-table:${marks}-->`)
  }

/** What LcTable draws its parts with: sort headers, and the checkboxes and bar of row selection. */
class TableBuilder {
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
    readonly selectName: string,
    private readonly host: Host,
  ) {}

  /** The id of the bar's form, which the rows' checkboxes name; null without actions. */
  get actionsForm(): string | null {
    return this.actionsOn ? `${this.id}-actions` : null
  }

  /** A column header that links to the page sorted by key. */
  Sort = ({ label, key, ...props }: LcTableSortProps): Html => {
    const [{ default: initial, first, direction: only }, rest] = parse("table", "Sort", props)
    lcLabel(label, "label")
    const query = this.host.query ?? {}
    const sorted = lastOf(query[this.sortParam])
    const current =
      sorted && sorted === String(key)
        ? (only ?? (lastOf(query[this.directionParam]) === "desc" ? "desc" : "asc"))
        : sorted
          ? null
          : (initial ?? null)
    const following =
      only ?? ({ asc: "desc", desc: "asc" } as Record<string, string>)[String(current)] ?? first
    const params = Object.fromEntries(
      Object.entries(query).filter(([name]) => name !== this.pageParam),
    )
    const href = `${this.host.path ?? "/"}?${toQuery({ ...params, [this.sortParam]: String(key), [this.directionParam]: String(following) })}`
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
          <LcIcon name={arrow as IconName} variant="micro" />
        </a>
      </th>
    )
  }

  /** The header cell whose checkbox selects every row that shows. */
  SelectAll = (props: LcTableSelectAllProps): Html => {
    const [{ matching, matchingName }, rest] = parse("table", "SelectAll", props)
    if (matching != null && matching < 0)
      throw new TypeError("LcTable: matching is a count of rows, 0 or more")
    this.matching = matching ?? null
    this.matchingName = matchingName
    this.selectable = true
    return (
      <th {...attributes({ scope: "col", data: { slot: "table-select" } }, rest)}>
        <LcCheckbox label={null} aria-label={t("lostcoords.ui.table.select_all")} />
      </th>
    )
  }

  /** The cell with a row's checkbox. */
  Select = ({ value, ...props }: LcTableSelectProps): Html => {
    const [{ label, checked }, rest] = parse("table", "Select", props)
    lcLabel(label, "label")
    this.selectable = true
    this.rows = true
    if (checked) this.checked += 1
    return (
      <td {...attributes({ data: { slot: "table-select" } }, rest)}>
        <LcCheckbox
          label={null}
          name={this.selectName}
          value={value}
          checked={checked}
          uncheckedValue={null}
          form={this.actionsForm}
          aria-label={t("lostcoords.ui.table.select", { label })}
        />
      </td>
    )
  }

  /** The bar's form, which every row's checkbox belongs to. Render it before the rows; it writes nothing where it is. */
  Actions = ({ children, url, authenticityToken: token, ...props }: LcTableActionsProps): Html => {
    if (children === undefined)
      throw new TypeError("LcTable: Actions needs the submit buttons as children")
    if (this.rows)
      throw new TypeError(
        "LcTable: render Actions before the rows: each row's checkbox names its form",
      )
    this.selectable = true
    this.actionsOn = true
    this.renderedActions = formWith(
      {
        url: String(url),
        authenticityToken: token as string | undefined,
        ...merge({ id: `${this.id}-actions`, data: { slot: "table-actions" } }, props),
      },
      children,
    )
    return nothing
  }
}

/**
 * A table in a region that scrolls sideways when the table is wider than its container. The sort
 * links read the page's path and query from the host prop (see host.ts).
 */
function Table({ children, host, ...props }: LcTableProps & { host?: Host }): Html {
  const [
    {
      label,
      scroll,
      variant,
      padding,
      tableAttributes: given,
      sortParam,
      directionParam,
      pageParam,
      selectName,
    },
    rest,
  ] = parse("table", "LcTable", props)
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
    throw new TypeError("LcTable: a scrolling table needs label or aria-labelledby")
  if (!scroll && variant === "framed")
    throw new TypeError(
      'LcTable: variant "framed" frames the scrolling region; scroll false has none',
    )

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
    hostOf(host),
  )
  const body = raw(
    render(children).replace(MARK, (_, mark) => {
      const entry = deferred.get(Number(mark))
      deferred.delete(Number(mark))
      if (!entry) return ""
      return render((builder[entry.name] as (props: unknown) => Html)(entry.props))
    }),
  )
  if (builder.selectable && !id)
    throw new TypeError(
      "LcTable: a table with row selection needs label or id, which its bar's ids start from",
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
            <LcButton
              variant="ghost"
              size="sm"
              hidden
              aria-pressed="false"
              data-slot="table-matching"
            >
              {t("lostcoords.ui.table.matching", { count: delimited(matching) })}
            </LcButton>,
            hiddenFieldTag(String(builder.matchingName), true, {
              id: null,
              disabled: true,
              form: builder.actionsForm,
              data: { slot: "table-matching-field" },
            }),
          ]}
      {builder.renderedActions}
      <LcIconButton
        label={t("lostcoords.ui.table.clear")}
        icon="x-mark"
        size="sm"
        data-slot="table-clear"
      />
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

export const LcTable = Object.assign(scoped(Table), {
  Sort: defer<LcTableSortProps>("Sort"),
  SelectAll: defer<LcTableSelectAllProps>("SelectAll"),
  Select: defer<LcTableSelectProps>("Select"),
  Actions: defer<LcTableActionsProps>("Actions"),
})
