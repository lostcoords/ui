/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass } from "../attributes.ts"
import type {
  DockActionPartProps,
  DockMenuActionPartProps,
  DockMenuPartProps,
  DockNavPartProps,
  DockProps,
} from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel, lcTransitionName, linkTo, parameterize } from "../support.tsx"
import { glassClasses } from "./glass.tsx"
import { lcIcon } from "./icon.tsx"
import { lcNavList, type NavListBuilder } from "./nav_list.tsx"
import { WIRING } from "./panel.tsx"

type Lazy<Builder> = Child | ((builder: Builder) => Child)

/** The builder lc_dock's menu yields. */
export class DockMenuBuilder {
  private count = 0
  readonly signatures = { action: ["label"] }

  /** An action that fans out above the dock's button; the menu closes after it runs. */
  action = (props: DockMenuActionPartProps): Html => {
    const { label, ...options } = props
    const [{ icon, href, primary }, rest] = parse("dock", "menu_action", options)
    lcLabel(label, "label")
    this.count += 1
    const defaults = {
      role: "menuitem",
      tabindex: -1,
      style: `--_lc-dock-action-index: ${this.count}`,
      data: {
        slot: "dock-action",
        primary: primary ? true : null,
        action: "click->lc-menu#close",
      },
    }
    const content = [
      <span data-slot="dock-action-label">{label}</span>,
      <span class={glassClasses("disc")} data-slot="dock-action-icon">
        {lcIcon({ name: icon as string })}
      </span>,
    ]
    return href ? (
      linkTo(content, href as string, attributes(defaults, rest))
    ) : (
      <button {...attributes(defaults, rest, { type: "button" })}>{content}</button>
    )
  }
}

/** The builder lc_dock yields: `dock.nav`, `dock.menu` and `dock.action`. */
export class DockBuilder {
  readonly signatures = { nav: [], menu: [], action: ["label"] }

  /** The primary destinations, each icon above its label; yields the lc_nav_list builder. */
  nav = (props: DockNavPartProps = {}, block?: Lazy<NavListBuilder>): Html =>
    lcNavList({ orientation: "horizontal", dock_until: false, ...props } as never, block)

  /** A round button at the end of the dock whose actions fan out above it. */
  menu = (props: DockMenuPartProps, block?: Lazy<DockMenuBuilder>): Html => {
    const [{ label, icon, id: given }, rest] = parse("dock", "menu", props)
    lcLabel(label, "label")
    if (block === undefined) throw new TypeError("dock menu needs a block")
    const id = given ?? `${parameterize(String(label)) || "dock"}-menu`
    const actions = typeof block === "function" ? block(new DockMenuBuilder()) : block
    const trigger = {
      type: "button",
      class: glassClasses("disc"),
      aria: { label, haspopup: "menu", expanded: false, controls: id },
      data: { slot: "dock-button", ...WIRING.menu.trigger },
    }
    return (
      <div
        {...attributes(
          { class: "lc-panel-host", data: { slot: "dock-menu", ...WIRING.menu.host } },
          rest,
        )}
      >
        <div aria-hidden="true" data-slot="dock-scrim" data-action="click->lc-menu#close" />
        <button {...attributes(trigger)}>{lcIcon({ name: icon as string })}</button>
        <div
          {...attributes({
            id,
            popover: "manual",
            role: "menu",
            aria: { label },
            data: { slot: "dock-actions", side: "top", align: "end", ...WIRING.menu.panel },
          })}
        >
          {actions}
        </div>
      </div>
    )
  }

  /** A round button at the end of the dock that does one thing: a link with href:, or a button. */
  action = (props: DockActionPartProps): Html => {
    const { label, ...options } = props
    const [{ icon, href }, rest] = parse("dock", "action", options)
    lcLabel(label, "label")
    const defaults = {
      class: glassClasses("disc"),
      aria: { label },
      data: { slot: "dock-button" },
    }
    const content = lcIcon({ name: icon as string })
    return href ? (
      linkTo(content, href as string, attributes(defaults, rest))
    ) : (
      <button {...attributes(defaults, rest, { type: "button" })}>{content}</button>
    )
  }
}

/** A bar that floats at the bottom of a phone's screen. It yields a builder: dock.nav, dock.menu and dock.action. */
export function lcDock(
  props: DockProps,
  content?: Child | ((builder: DockBuilder) => Child),
): Html {
  const [{ until: breakpoint, transition_name: transitionName }, rest] = parse(
    "dock",
    "lc_dock",
    props,
  )
  if (content === undefined) throw new TypeError("lc_dock needs a block")
  const classes = lcClass("lc-dock", breakpoint ? `until-${breakpoint}` : null)
  const defaults = attributes(
    { class: classes, data: { slot: "dock", controller: "lc-dock", lc_top_layer_floor: "" } },
    lcTransitionName(transitionName) ?? {},
  )
  const parts = typeof content === "function" ? content(new DockBuilder()) : content
  return <div {...attributes(defaults, rest)}>{parts}</div>
}
