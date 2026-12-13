/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { lcClass } from "../attributes.ts"
import type { LcGlassProps } from "../generated/types.ts"
import { wrapper } from "../root.ts"

/** The glass classes, for a component that is glass itself: a glass button, a toast, a menu panel. */
export const glassClasses = (variant = "bar"): string => lcClass("lc-glass", variant)

/** The floating control layer: chrome that sits over content, never a card or a section. */
export const LcGlass = wrapper<LcGlassProps>("glass", "LcGlass")
