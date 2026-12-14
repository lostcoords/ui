// What Ruby's lc_root, lc_element and lc_wrapper do, over the same rows (root: and modifiers: in
// spec/components, written to generated/specs.ts): a component's root class, its data-slot, the
// classes its options add, the tag it is written as.

import { type Attrs, attributes, lcClass } from "./attributes.ts"
import { specs } from "./generated/specs.ts"
import { type Child, type Html, h } from "./jsx.ts"
import { type Options, parse } from "./spec.ts"

const named = (component: string) =>
  specs[component] ??
  (() => {
    throw new TypeError(`No component ${component}`)
  })()

/** The classes the options add to the root's, or to a piece's, in the order the rows are written (Component#modifier_names). */
export function modifierNames(component: string, options: Options, on?: string): string[] {
  const out: string[] = []
  for (const row of named(component).modifiers ?? []) {
    if (row.on !== on) continue
    const value = options[row.option]
    if (value == null || value === false || value === "") continue
    if (row.omit !== undefined && String(value) === String(row.omit)) continue
    if (row.when !== undefined && String(value) !== String(row.when)) continue
    if (row.sameAs && String(value) === String(options[row.sameAs])) continue
    const name = row.name ?? (value === true ? row.option : String(value))
    out.push(row.prefix ? `${row.prefix}-${name}` : name)
  }
  return out
}

/** The attributes of the root, or of a piece (an element inside it the table names under pieces), from the component's table: its class (then a `class` of the helper's own), data-slot and the helper's other defaults. */
export function pieceDefaults(
  component: string,
  piece: string | undefined,
  options: Options,
  defaults: Attrs = {},
): Attrs {
  const spec = piece ? named(component).pieces?.[piece] : named(component).root
  if (!spec) throw new TypeError(`${component} declares no ${piece ?? "root"}`)
  const { class: own, data, ...more } = defaults
  const classes = [
    spec.class ? lcClass(spec.class, ...modifierNames(component, options, piece)) : null,
    own,
  ].filter(Boolean)
  const base: Attrs = {
    ...(classes.length ? { class: classes.join(" ") } : {}),
    ...spec.attrs,
    ...more,
  }
  if (spec.slot || data)
    base.data = { ...(spec.slot ? { slot: spec.slot } : {}), ...((data as Attrs) ?? {}) }
  return base
}

/** A piece's attributes, ready to spread: its defaults merged with the caller's, which a piece that declares attributes takes from that option. */
export function pieceAttrs(
  component: string,
  piece: string | undefined,
  options: Options,
  given: Attrs | null | undefined,
  defaults?: Attrs,
  required?: Attrs,
): Record<string, string> {
  const own = piece ? named(component).pieces?.[piece]?.attributes : undefined
  return attributes(
    pieceDefaults(component, piece, options, defaults),
    own ? ((options[own] as Attrs | undefined) ?? {}) : (given ?? {}),
    required,
  )
}

export const rootDefaults = (component: string, options: Options, defaults?: Attrs): Attrs =>
  pieceDefaults(component, undefined, options, defaults)

/** The root's attributes, ready to spread: its defaults merged with the caller's. */
export const rootAttrs = (
  component: string,
  options: Options,
  given: Attrs,
  defaults?: Attrs,
  required?: Attrs,
): Record<string, string> => pieceAttrs(component, undefined, options, given, defaults, required)

/** The root element, written from the table: its tag (the as prop, or the element it declares), the root's attributes and the children. */
export function element(
  component: string,
  taker: string,
  options: Options,
  given: Attrs,
  children?: Child,
  defaults?: Attrs,
  required?: Attrs,
): Html {
  const declared = named(component).takers[taker]?.element
  const tag = (declared?.option && options[declared.option]) || declared?.tags[0]
  if (!tag) throw new TypeError(`${taker} declares no element`)
  return h(tag, rootAttrs(component, options, given, defaults, required), children)
}

/** A component that is only its root element around its children: the whole component, from the table. */
export const wrapper =
  <Props extends { children?: Child }>(component: string, taker: string) =>
  ({ children, ...props }: Props): Html => {
    const [options, rest] = parse(component, taker, props)
    return element(component, taker, options, rest, children)
  }
