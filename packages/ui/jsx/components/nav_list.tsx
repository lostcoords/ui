/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, lcClass } from "../attributes.ts"
import type { LcNavListGroupProps, LcNavListLinkProps, LcNavListProps } from "../generated/types.ts"
import { hostOf } from "../host.ts"
import { type Child, type Html, h, render } from "../jsx.ts"
import { parse } from "../spec.ts"
import { collect, lcLabel, lcTransitionName, linkTo, part, scoped } from "../support.tsx"
import { glassClasses } from "./glass.tsx"
import { LcIcon } from "./icon.tsx"

/** What LcNavList collects: its Link and Group parts, with the current link they have rendered. */
class NavListBuilder {
  /** The current link's aria-current, once a link has one. */
  currentLink: unknown = null

  constructor(
    private readonly currentPath: string | null,
    private readonly sidebarDock: boolean,
  ) {}

  /** Whether a link is the page the reader is on: current_path: is given, as Rails reads it from the request. */
  private onPage = (url: string): boolean =>
    this.currentPath != null && url.replace(/[?#].*/, "") === this.currentPath.replace(/[?#].*/, "")

  /** Whether a link it has rendered is the current page. */
  isCurrent = (): boolean => this.currentLink != null && this.currentLink !== false

  /**
   * A current link's icon turns solid. Text as its children is the label; any element among them
   * replaces the icon, label and count, as in `<LcNavList.Link url="/x"><b>Own</b></LcNavList.Link>`.
   */
  Link = ({ children, url, ...props }: LcNavListLinkProps): Html => {
    const [{ icon, current: asked, count }, rest] = parse("nav_list", "Link", props)
    if (!url) throw new TypeError("LcNavList: a Link needs a url")
    const current = asked === "auto" ? (this.onPage(url) ? "page" : null) : asked
    this.currentLink ||= current
    let content: Child
    const texts = Array.isArray(children) ? children : [children]
    if (
      texts.length &&
      texts.every((text) => typeof text === "string" || typeof text === "number")
    ) {
      const label = texts.join("")
      content = [
        icon ? <LcIcon name={icon} variant={current ? "solid" : "outline"} /> : null,
        <span data-slot="nav-list-label">{label}</span>,
        count == null ? null : <span data-slot="nav-list-count">{String(count)}</span>,
      ]
    } else {
      if (!render(children)) throw new TypeError("LcNavList: a Link needs a label")
      content = children
    }
    const defaults = {
      aria: { current: current ? String(current) : null },
      data: { slot: "nav-list-link" },
    }
    return <li data-slot="nav-list-item">{linkTo(content, url, attributes(defaults, rest))}</li>
  }

  /** A titled group of links in a column. */
  Group = ({ children, title, ...props }: LcNavListGroupProps): Html => {
    if (this.sidebarDock)
      throw new TypeError("LcNavList: a vertical dock needs links without groups")
    const [, rest] = parse("nav_list", "Group", props)
    return (
      <li {...attributes({ data: { slot: "nav-list-group" } }, rest)}>
        <span aria-hidden="true" data-slot="nav-list-group-title">
          {title}
        </span>
        <ul {...attributes({ role: "list", aria: { label: title } })}>{children}</ul>
      </li>
    )
  }
}

/**
 * Links to the pages of a section, written as `<LcNavList.Link>` and `<LcNavList.Group>`; a link to the page the reader is on is marked aria-current="page", and one mark is at it at once (slide: moves it there).
 */
function NavList({ children, ...props }: LcNavListProps): Html {
  const [
    {
      label,
      orientation,
      indicator,
      size,
      sizeUntil,
      slide,
      scroll,
      equal,
      dockUntil,
      transitionName,
      currentPath,
    },
    rest,
  ] = parse("nav_list", "LcNavList", props)
  lcLabel(label, "label")
  const dock = dockUntil != null
  const sidebarDock = dock && orientation === "vertical"
  if (sidebarDock && (!dockUntil || indicator !== "fill"))
    throw new TypeError(
      'LcNavList: a vertical dock needs a dockUntil breakpoint and indicator="fill"',
    )
  if (sizeUntil && size === "sm")
    throw new TypeError(
      'LcNavList: sizeUntil makes the row compact below a breakpoint; size="sm" is compact at every width',
    )
  if (equal && orientation !== "horizontal")
    throw new TypeError('LcNavList: equal needs orientation="horizontal"')
  if (children === undefined) throw new TypeError("LcNavList needs links")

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
  const links = new NavListBuilder(
    (currentPath as string | null) ?? hostOf().path ?? "/",
    sidebarDock,
  )
  const { all: items } = collect(
    children,
    "LcNavList",
    links as unknown as Parameters<typeof collect>[2],
  )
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

export const LcNavList = Object.assign(scoped(NavList), {
  Link: part<LcNavListLinkProps>("LcNavList", "Link"),
  Group: part<LcNavListGroupProps>("LcNavList", "Group"),
})
