/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { attributes, lcClass, merge } from "../attributes.ts"
import type {
  LcAppHeaderActionsProps,
  LcAppHeaderNavProps,
  LcAppHeaderProps,
  LcAppHeaderStartProps,
} from "../generated/types.ts"
import { type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { collect, lcTransitionName, part, scoped } from "../support.tsx"
import { t } from "../translate.ts"
import { LcNavList } from "./nav_list.tsx"

/** What LcAppHeader collects: the Start of the bar, its Nav links and its Actions. */
const appHeaderParts = {
  /** The start of the bar: the logo, usually a link home, or a back button. */
  Start: ({ children, ...props }: LcAppHeaderStartProps): Html => (
    <div {...attributes({ data: { slot: "app-header-start" } }, props)}>{children}</div>
  ),

  /** A row of links (`<LcNavList.Link>`) with a sliding indicator. Hide it on phones with class="max-sm:hidden" when a dock or menu carries the same links. */
  Nav: ({ children, ...props }: LcAppHeaderNavProps): Html => (
    <LcNavList label={t("lostcoords.ui.app_header.navigation")} orientation="horizontal" {...props}>
      {children}
    </LcNavList>
  ),

  /** Controls at the end of the bar, such as search, a theme switch or an account menu. */
  Actions: ({ children, ...props }: LcAppHeaderActionsProps): Html => (
    <div {...attributes({ data: { slot: "app-header-actions" } }, props)}>{children}</div>
  ),
}

/** The page's sticky header: a bar whose glass shows once the page scrolls. */
function AppHeader({ children, ...props }: LcAppHeaderProps): Html {
  const [{ variant, barAttributes, transitionName }, rest] = parse(
    "app_header",
    "LcAppHeader",
    props,
  )
  if (children === undefined) throw new TypeError("LcAppHeader needs content")
  const defaults = merge(
    {
      class: lcClass("lc-app-header", variant === "bar" ? "bar" : null),
      data: { slot: "app-header" },
    },
    lcTransitionName(transitionName) ?? {},
  )
  return (
    <header {...attributes(defaults, rest)}>
      <div {...attributes({ data: { slot: "app-header-bar" } }, barAttributes)}>
        <span
          class={lcClass("lc-glass", variant === "bar" ? "bar" : null)}
          aria-hidden="true"
          data-slot="app-header-glass"
        />
        {collect(children, "LcAppHeader", appHeaderParts).all}
      </div>
    </header>
  )
}

export const LcAppHeader = Object.assign(scoped(AppHeader), {
  Start: part<LcAppHeaderStartProps>("LcAppHeader", "Start"),
  Nav: part<LcAppHeaderNavProps>("LcAppHeader", "Nav"),
  Actions: part<LcAppHeaderActionsProps>("LcAppHeader", "Actions"),
})
