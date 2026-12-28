// The automatic JSX runtime, for an app that compiles with `"jsx": "react-jsx", "jsxImportSource": "@lostcoords/ui"`
// (`@lostcoords/ui/jsx-runtime` and `jsx-dev-runtime`, as hono/jsx and preact name theirs). It writes the same strings
// as `h`, the classic factory the kit's own files use. An app on tsf keeps tsf's runtime and writes the kit's components in it:
// their Html carries the shared marker (SAFE in jsx.ts), so each runtime writes the other's as it is.
import { type Child, type Component, Fragment, type Html, h } from "./jsx.ts"

export { Fragment }

type Props = Record<string, unknown> & { children?: Child }

/** What the compiler calls for an element: `children` is a prop. */
export function jsx(type: string | Component<never>, props: Props): Html {
  const { children, ...rest } = props
  return children === undefined ? h(type, rest) : h(type, rest, children)
}

/** An element whose children are several written ones: the same, with a list. */
export function jsxs(type: string | Component<never>, props: Props): Html {
  const { children, ...rest } = props
  return h(type, rest, ...(children as Child[]))
}

// The development transform uses one entry for every arity. Pass children through intact.
// Spreading them would throw for a missing child and unwrap a component's single-item array.
export const jsxDEV = jsx

export namespace JSX {
  export type Element = Html
  export interface ElementChildrenAttribute {
    children: unknown
  }
  export interface IntrinsicElements {
    [tag: string]: Record<string, unknown>
  }
}
