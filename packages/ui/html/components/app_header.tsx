/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */

import { type Attrs, attributes, lcClass, merge } from "../attributes.ts"
import type {
  AppHeaderActionsPartProps,
  AppHeaderNavPartProps,
  AppHeaderProps,
  AppHeaderStartPartProps,
} from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"
import { captureContent, lcTransitionName } from "../support.tsx"

/** What the block of lc_app_header yields: the start of the bar, its links and its actions. */
export interface AppHeaderBuilder {
  start(props?: AppHeaderStartPartProps, content?: Child): Html
  nav(props?: AppHeaderNavPartProps, content?: unknown): Html
  actions(props?: AppHeaderActionsPartProps, content?: Child): Html
}

const builder: AppHeaderBuilder = {
  start: (props = {}, content) => (
    <div {...attributes({ data: { slot: "app-header-start" } }, props)}>{content}</div>
  ),
  nav: () => {
    throw new TypeError("header.nav needs lc_nav_list, which is not in the TypeScript core yet")
  },
  actions: (props = {}, content) => (
    <div {...attributes({ data: { slot: "app-header-actions" } }, props)}>{content}</div>
  ),
}

/** The page's sticky header: a bar whose glass shows once the page scrolls. */
export function lcAppHeader(
  props: AppHeaderProps = {},
  content?: Child | ((builder: AppHeaderBuilder) => Child),
): Html {
  const [{ variant, bar_attributes, transition_name }, rest] = parse(
    "app_header",
    "lc_app_header",
    props,
  )
  if (content === undefined) throw new TypeError("lc_app_header needs a block")
  const defaults = merge(
    { class: "lc-app-header", data: { slot: "app-header" } },
    lcTransitionName(transition_name) ?? {},
  )
  return (
    <header {...attributes(defaults, rest)}>
      <div {...attributes({ data: { slot: "app-header-bar" } }, bar_attributes)}>
        <span
          class={lcClass("lc-glass", variant === "bar" ? "bar" : null)}
          aria-hidden="true"
          data-slot="app-header-glass"
        />
        {captureContent(content, builder)}
      </div>
    </header>
  )
}
