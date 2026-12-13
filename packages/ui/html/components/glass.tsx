/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, lcClass } from "../attributes.ts"
import type { GlassProps } from "../generated/types.ts"
import { type Child, type Html, h } from "../jsx.ts"
import { parse } from "../spec.ts"

/** The glass classes, for a component that is glass itself: a glass button, a toast, a menu panel. */
export const glassClasses = (variant = "bar"): string => lcClass("lc-glass", variant)

/** The floating control layer: chrome that sits over content, never a card or a section. */
export function lcGlass(props: GlassProps = {}, content?: Child): Html {
  const [{ variant, as }, rest] = parse("glass", "lc_glass", props)
  return h(
    as ?? "div",
    attributes({ class: glassClasses(variant), data: { slot: "glass" } }, rest),
    content,
  )
}
