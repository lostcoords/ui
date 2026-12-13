/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass } from "../attributes.ts"
import type {
  NavListGroupPartProps,
  NavListLinkPartProps,
  NavListProps,
} from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel, lcTransitionName, linkTo } from "../support.tsx"
import { glassClasses } from "./glass.tsx"
import { lcIcon } from "./icon.tsx"

type Lazy = Child | ((builder?: never) => Child)
const resolve = (content?: Lazy): Child => (typeof content === "function" ? content() : content)

/** The builder lc_nav_list yields: `nav.link` and `nav.group`. */
export class NavListBuilder {
  /** The current link's aria-current, once a link has one. */
  currentLink: unknown = null
  readonly signatures = { link: ["label", "url"], group: ["title"] }

  constructor(private readonly currentPath: string | null = null) {}

  /** Whether a link is the page the reader is on: current_path: is given, as Rails reads it from the request. */
  private onPage = (url: string): boolean =>
    this.currentPath != null && url.replace(/[?#].*/, "") === this.currentPath.replace(/[?#].*/, "")

  /** Whether a link it has rendered is the current page. */
  isCurrent = (): boolean => this.currentLink != null && this.currentLink !== false

  /** A current link's icon turns solid. A block replaces the icon, label and count, as in `nav.link(url) { … }`. */
  link = (props: NavListLinkPartProps = {}, block?: Lazy): Html => {
    const { label, url: given, ...options } = props
    const [{ icon, current: asked, count }, rest] = parse("nav_list", "link", options)
    const url = (block !== undefined ? label : given) as string
    if (!url) throw new TypeError("nav link needs a URL")
    const current = asked === "auto" ? (this.onPage(url) ? "page" : null) : asked
    this.currentLink ||= current
    let content: Child
    if (block !== undefined) content = resolve(block)
    else {
      lcLabel(label, "label")
      content = [
        icon ? lcIcon({ name: icon as string, variant: current ? "solid" : "outline" }) : null,
        <span data-slot="nav-list-label">{label as Child}</span>,
        count == null ? null : <span data-slot="nav-list-count">{String(count)}</span>,
      ]
    }
    const defaults = {
      aria: { current: current ? String(current) : null },
      data: { slot: "nav-list-link" },
    }
    return <li data-slot="nav-list-item">{linkTo(content, url, attributes(defaults, rest))}</li>
  }

  /** A titled group of links in a column; it yields the builder too, so a group can be written alone. */
  group = (
    props: NavListGroupPartProps,
    block?: Child | ((builder: NavListBuilder) => Child),
  ): Html => {
    const { title, ...rest } = props
    return (
      <li {...attributes({ data: { slot: "nav-list-group" } }, rest)}>
        <span aria-hidden="true" data-slot="nav-list-group-title">
          {title}
        </span>
        <ul {...attributes({ role: "list", aria: { label: title } })}>
          {typeof block === "function" ? block(this) : block}
        </ul>
      </li>
    )
  }
}

/** Links to the pages of a section; a link to the page the reader is on is marked aria-current="page", and one mark is at it at once (slide: moves it there). */
export function lcNavList(
  props: NavListProps,
  content?: Child | ((builder: NavListBuilder) => Child),
): Html {
  const [
    {
      label,
      orientation,
      indicator,
      size,
      size_until: sizeUntil,
      slide,
      scroll,
      equal,
      dock_until: dockUntil,
      transition_name: transitionName,
      current_path: currentPath,
    },
    rest,
  ] = parse("nav_list", "lc_nav_list", props)
  lcLabel(label, "label")
  const dock = dockUntil != null
  if (dock && orientation !== "horizontal")
    throw new TypeError("dock_until: needs orientation: :horizontal")
  if (sizeUntil && size === "sm")
    throw new TypeError(
      "size_until: makes the row compact below a breakpoint; size: :sm is compact at every width",
    )
  if (equal && orientation !== "horizontal")
    throw new TypeError("equal: needs orientation: :horizontal")
  if (content === undefined) throw new TypeError("lc_nav_list needs a block")

  const classes = lcClass(
    "lc-nav-list",
    orientation === "horizontal" ? "horizontal" : null,
    indicator,
    size === "sm" ? "sm" : null,
    sizeUntil ? `sm-until-${sizeUntil}` : null,
    slide ? "slide" : null,
    equal ? "equal" : null,
    dockUntil ? `dock-until-${dockUntil}` : dock ? "dock" : null,
  )
  const links = new NavListBuilder(currentPath as string | null)
  const items = typeof content === "function" ? content(links) : content
  // Named, its indicator is named too, so a view transition slides it from the last page's link.
  const named = lcTransitionName(transitionName)
  const style = named
    ? { style: `${named.style}; --_lc-nav-indicator-transition-name: ${transitionName}-indicator` }
    : {}
  const defaults = attributes(
    {
      class: classes,
      aria: { label },
      data: {
        slot: "nav-list",
        controller: "lc-nav",
        lc_current: links.isCurrent() ? "" : null,
        lc_nav_scroll: scroll === "keep" ? null : String(scroll),
      },
    },
    style,
  )
  return (
    <nav {...attributes(defaults, rest)}>
      {dock ? (
        <span class={glassClasses("panel")} aria-hidden="true" data-slot="nav-list-glass" />
      ) : null}
      <span aria-hidden="true" data-slot="nav-list-indicator" />
      <ul {...attributes({ role: "list" })}>{items}</ul>
    </nav>
  )
}
