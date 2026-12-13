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

/** The classes the options add to the root's, in the order the rows are written (Component#modifier_names). */
export function modifierNames(component: string, options: Options): string[] {
  const out: string[] = []
  for (const row of named(component).modifiers ?? []) {
    const value = options[row.option]
    if (value == null || value === false || value === "") continue
    if (row.omit !== undefined && String(value) === String(row.omit)) continue
    if (row.when !== undefined && String(value) !== String(row.when)) continue
    const name = row.name ?? (value === true ? row.option : String(value))
    out.push(row.prefix ? `${row.prefix}-${name}` : name)
  }
  return out
}

/** The root's own attributes from the component's table: its class (then a `class` of the helper's own), data-slot and the helper's other defaults. */
export function rootDefaults(component: string, options: Options, defaults: Attrs = {}): Attrs {
  const spec = named(component).root
  if (!spec) throw new TypeError(`${component} declares no root`)
  const { class: own, data, ...more } = defaults
  const base: Attrs = {
    class: [lcClass(spec.class, ...modifierNames(component, options)), own]
      .filter(Boolean)
      .join(" "),
    ...more,
  }
  if (spec.slot || data)
    base.data = { ...(spec.slot ? { slot: spec.slot } : {}), ...((data as Attrs) ?? {}) }
  return base
}

/** The root's attributes, ready to spread: its defaults merged with the caller's. */
export const rootAttrs = (
  component: string,
  options: Options,
  given: Attrs,
  defaults?: Attrs,
  required?: Attrs,
): Record<string, string> => attributes(rootDefaults(component, options, defaults), given, required)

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
