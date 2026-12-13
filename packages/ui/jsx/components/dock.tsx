/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, lcClass } from "../attributes.ts"
import type {
  LcDockActionProps,
  LcDockMenuActionProps,
  LcDockMenuProps,
  LcDockNavProps,
  LcDockProps,
  LcNavListProps,
} from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import {
  collect,
  lcLabel,
  lcTransitionName,
  linkTo,
  parameterize,
  part,
  scoped,
} from "../support.tsx"
import { glassClasses } from "./glass.tsx"
import { LcIcon } from "./icon.tsx"
import { LcNavList } from "./nav_list.tsx"
import { WIRING } from "./panel.tsx"

/** What LcDock collects: Nav, Menu, MenuAction and Action. A menu's actions are numbered in the order they are written. */
class DockBuilder {
  private count = 0

  /** The primary destinations (`<LcNavList.Link>`), each icon above its label. */
  Nav = ({ children, ...props }: LcDockNavProps): Html => (
    <LcNavList orientation="horizontal" dockUntil={false} {...(props as LcNavListProps)}>
      {children}
    </LcNavList>
  )

  /** An action that fans out above the dock's button; the menu closes after it runs. */
  MenuAction = ({ label, ...options }: LcDockMenuActionProps): Html => {
    const [{ icon, href, primary }, rest] = parse("dock", "MenuAction", options)
    lcLabel(label, "label")
    this.count += 1
    const defaults = {
      role: "menuitem",
      tabindex: -1,
      style: `--_lc-dock-action-index: ${this.count}`,
      data: {
        slot: "dock-action",
        primary: primary ? true : null,
      },
    }
    const content = [
      <span data-slot="dock-action-label">{label}</span>,
      <span class={glassClasses("disc")} data-slot="dock-action-icon">
        <LcIcon name={icon as string} />
      </span>,
    ]
    return href ? (
      linkTo(content, href as string, attributes(defaults, rest))
    ) : (
      <button {...attributes(defaults, rest, { type: "button" })}>{content}</button>
    )
  }

  /** A round button at the end of the dock whose actions fan out above it. */
  Menu = ({ children, ...props }: LcDockMenuProps): Html => {
    const [{ label, icon, id: given }, rest] = parse("dock", "Menu", props)
    lcLabel(label, "label")
    if (children === undefined) throw new TypeError("LcDock's Menu needs its actions")
    const id = given ?? `${parameterize(String(label)) || "dock"}-menu`
    const trigger = {
      type: "button",
      class: glassClasses("disc"),
      aria: { label, haspopup: "menu", expanded: false, controls: id },
      data: { slot: "dock-button" },
    }
    return (
      <div
        {...attributes(
          { class: "lc-panel-host", data: { slot: "dock-menu", ...WIRING.menu.host } },
          rest,
        )}
      >
        <div aria-hidden="true" data-slot="dock-scrim" data-lc-menu-close="" />
        <button {...attributes(trigger)}>
          <LcIcon name={icon as string} />
        </button>
        <div
          {...attributes({
            id,
            popover: "manual",
            role: "menu",
            aria: { label },
            data: { slot: "dock-actions", side: "top", align: "end" },
          })}
        >
          {children}
        </div>
      </div>
    )
  }

  /** A round button at the end of the dock that does one thing: a link with href, or a button. */
  Action = ({ label, ...options }: LcDockActionProps): Html => {
    const [{ icon, href }, rest] = parse("dock", "Action", options)
    lcLabel(label, "label")
    const defaults = {
      class: glassClasses("disc"),
      aria: { label },
      data: { slot: "dock-button" },
    }
    const content = <LcIcon name={icon as string} />
    return href ? (
      linkTo(content, href as string, attributes(defaults, rest))
    ) : (
      <button {...attributes(defaults, rest, { type: "button" })}>{content}</button>
    )
  }
}

/** A bar that floats at the bottom of a phone's screen, with the parts Nav, Menu (holding MenuAction parts) and Action. */
function Dock({ children, ...props }: LcDockProps): Html {
  const [{ until: breakpoint, transitionName }, rest] = parse("dock", "LcDock", props)
  if (children === undefined) throw new TypeError("LcDock needs content")
  const classes = lcClass("lc-dock", breakpoint ? `until-${breakpoint}` : null)
  const defaults = attributes(
    { class: classes, data: { slot: "dock", controller: "lc-dock", lc_top_layer_floor: "" } },
    lcTransitionName(transitionName) ?? {},
  )
  const { all: parts } = collect(
    children,
    "LcDock",
    new DockBuilder() as unknown as Parameters<typeof collect>[2],
  )
  return <div {...attributes(defaults, rest)}>{parts}</div>
}

export const LcDock = Object.assign(scoped(Dock), {
  Nav: part<LcDockNavProps>("LcDock", "Nav"),
  Menu: part<LcDockMenuProps>("LcDock", "Menu"),
  MenuAction: part<LcDockMenuActionProps>("LcDock", "MenuAction"),
  Action: part<LcDockActionProps>("LcDock", "Action"),
})
