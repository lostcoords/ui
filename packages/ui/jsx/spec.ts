// The validator: what Component#parse does in Ruby, over the data bin/spec writes from
// spec/components. A helper parses its props into its options (checked, defaulted) and the rest,
// which are HTML attributes of the element they land on; anything else raises, naming what was likely meant.

import type { Attrs } from "./attributes.ts"
import {
  ariaNames,
  type ElementAttribute,
  elementAttributes,
  type GlobalAttribute,
  globalAttributes,
  type ViaOption,
  viaOptions,
  vocabulary,
} from "./generated/html.ts"
import { specs } from "./generated/specs.ts"
import type { HtmxAttributes } from "./index.ts"
import { Html } from "./jsx.ts"
import { t } from "./translate.ts"

export type { Child } from "./jsx.ts"
/** A bag of attributes with no names to check: an option such as bar_attributes:, or an element a component doesn't declare. */
export type Attributes = Record<string, unknown>

/**
 * The attributes a component takes beside its options: those of the element it writes (Tag, or any
 * element for `string`), the options of the Rails helpers it passes through to (Via) and of the kit's
 * (Extra), and any data-, aria- or hx- attribute. A name outside them is a compile error.
 */
export type ElementAttributes<
  Tag extends string = string,
  Via extends string = never,
  Extra extends string = never,
> = {
  [K in
    | GlobalAttribute
    | ElementAttribute[Tag & keyof ElementAttribute]
    | ViaOption[Via & keyof ViaOption]
    | Extra]?: unknown
} & { [K in `data-${string}` | `aria-${string}`]?: unknown } & HtmxAttributes

export type JsonValue = Scalar | JsonValue[] | { [key: string]: JsonValue }
type Scalar = string | number | boolean | null
export type Allowed =
  | Scalar
  | Record<string, never>
  | { type: string }
  | { range: [number, number] }
  | readonly Allowed[]
export interface OptionSpec {
  name: string
  flag?: true
  required?: true
  allowNil?: true
  values?: Allowed[]
  default?: Allowed | { t: string; with?: Record<string, string> }
}
interface Retired {
  name: string
  value?: string | boolean
  instead: string
  version: string
}
/** One row of a component's modifiers: the class an option adds to its root's (Component#modifier_names). */
export interface Modifier {
  option: string
  omit?: Scalar
  when?: Scalar
  sameAs?: string
  prefix?: string
  name?: string
  on?: string
}
/** The class and data-slot the table writes for the root or a piece, and the option whose hash is a piece's attributes. */
export interface Mark {
  class?: string
  slot?: string
  attributes?: string
  /** The attributes the element always carries. */
  attrs?: Attrs
}
export interface ComponentSpec {
  helpers: string[]
  /** The root element's class and data-slot, when the table writes them. */
  root?: Mark
  /** The elements inside the root that carry their own class, slot or attributes option. */
  pieces?: Record<string, Mark>
  modifiers?: Modifier[]
  takers: Record<
    string,
    {
      element: { tags: string[]; option: string | null; via: string[] } | null
      options: OptionSpec[]
      /** The positional arguments the taker takes, as props: the content is children. */
      arguments: string[]
      /** Whether its children may be a function of the builder it yields. */
      yields?: true
      /** The component whose parts this taker's children are, when they are not its own (a dock's nav holds LcNavList's links). */
      partsOf?: string
      /** The arguments when a block stands in for one (a toggle's label), if that moves the rest. */
      withBlock?: string[]
    }
  >
  removed: Retired[]
}

/** How a message writes an option: iconPosition, or iconPosition="end" with its value. */
const prop = (name: string, value?: unknown): string =>
  value === undefined
    ? name
    : typeof value === "string"
      ? `${name}=${JSON.stringify(value)}`
      : `${name}={${inspect(value)}}`

/** The options of a helper, checked and defaulted. */
export type Options = Record<string, any>

const inspect = (value: unknown): string =>
  value instanceof Html ? "html" : (JSON.stringify(value) ?? String(value))
const globals: ReadonlySet<string> = new Set(globalAttributes)
const sets = (table: Record<string, readonly string[]>): Record<string, ReadonlySet<string>> =>
  Object.fromEntries(Object.entries(table).map(([name, names]) => [name, new Set(names)]))
const elements = sets(elementAttributes)
const viaNames = sets(viaOptions)
const owners = new Map<string, string>()
for (const [name, spec] of Object.entries(specs))
  for (const helper of spec.helpers) owners.set(helper, name)

function matches(allowed: Allowed, value: unknown): boolean {
  if (Array.isArray(allowed))
    return (
      Array.isArray(value) &&
      allowed.length === value.length &&
      allowed.every((item, index) => matches(item, value[index]))
    )
  if (allowed !== null && typeof allowed === "object") {
    if (!("type" in allowed) && !("range" in allowed))
      return typeof value === "object" && value !== null && !Array.isArray(value)
    if ("range" in allowed)
      return typeof value === "number" && value >= allowed.range[0] && value <= allowed.range[1]
    if (allowed.type === "html") return value instanceof Html
    if (allowed.type === "integer") return Number.isInteger(value)
    if (allowed.type === "number") return typeof value === "number"
    if (allowed.type === "string") return typeof value === "string"
    return typeof value === "object" && value !== null
  }
  return allowed === value
}

function describe(allowed: Allowed): string {
  if (allowed !== null && typeof allowed === "object" && !Array.isArray(allowed))
    return "range" in allowed
      ? `${allowed.range[0]}..${allowed.range[1]}`
      : "type" in allowed
        ? allowed.type
        : "hash"
  return inspect(allowed)
}

/** The name an error uses for a helper or one of its parts: LcButton, or LcNavList's Link. */
const called = (spec: ComponentSpec, taker: string): string =>
  spec.helpers.includes(taker) ? taker : `${spec.helpers[0]}'s ${taker}`

function check(option: OptionSpec, value: unknown, spec: ComponentSpec, taker: string): unknown {
  if (!option.values && !option.flag) return value
  if (value == null && (option.default == null || option.allowNil)) return value
  if (option.flag && (value === true || value === false || value == null)) return value === true
  const allowed = option.values ?? []
  if (allowed.some((candidate) => matches(candidate, value))) return value
  throw new TypeError(
    `Invalid ${option.name}: ${inspect(value)} for ${called(spec, taker)}. Expected one of: ${allowed.map(describe).join(", ")}`,
  )
}

const written = (retired: Retired) =>
  retired.value === undefined ? retired.name : prop(retired.name, retired.value)
const given = (retired: Retired, props: Attrs) =>
  retired.name in props &&
  (retired.value === undefined || String(props[retired.name]) === retired.value)

/** Whether key is an attribute of one of tags: global, the element's own, data and aria, a hyphenated name, or an option of a helper they pass through. */
export function isAttribute(key: string, tags: readonly string[], via: readonly string[]): boolean {
  const name = key.toLowerCase()
  if (
    name.includes("-") ||
    globals.has(name) ||
    tags.some((tag) => elements[tag]?.has(name)) ||
    via.some((helper) => viaNames[helper]?.has(key))
  )
    return true
  return via.some((helper) => {
    const owner = owners.get(helper)
    const inner = owner && specs[owner]?.takers[helper]
    return inner
      ? inner.options.some((option) => option.name === key) ||
          (inner.element ? isAttribute(key, inner.element.tags, inner.element.via) : false)
      : false
  })
}

const distance = (a: string, b: string): number => {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(
        (row[j] as number) + 1,
        (next[j - 1] as number) + 1,
        (row[j - 1] as number) + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
    row = next
  }
  return row[b.length] as number
}

/** The declared options key likely meant, as the hints that name them: a part's attributes, one whose values hold the value given, one of the same vocabulary, the ARIA state of that name, or one spelled close to it. */
function suggestions(key: string, value: unknown, declared: OptionSpec[]): string[] {
  const part = declared.find((candidate) => candidate.name === `${key}Attributes`)
  if (part && typeof value === "object" && value !== null && !Array.isArray(value))
    return [part.name]
  if (typeof value === "string") {
    const byValue = declared.filter(
      (candidate) => !candidate.flag && candidate.values?.includes(value),
    )
    if (byValue.length) return byValue.map((candidate) => prop(candidate.name, value))
  }
  const names = declared.map((candidate) => candidate.name)
  const synonyms = vocabulary
    .filter((group) => (group as readonly string[]).includes(key))
    .flat()
    .filter((name) => names.includes(name))
  if (synonyms.length) return synonyms
  if ((ariaNames as readonly string[]).includes(key))
    return [prop(`aria-${key}`, value === undefined ? true : value)]
  return names.filter((name) => distance(key, name) <= Math.max(1, Math.floor(key.length / 4)))
}

function unknownMessage(
  key: string,
  value: unknown,
  spec: ComponentSpec,
  taker: string,
  tags: string[],
): string {
  const declared = spec.takers[taker]?.options ?? []
  const elsewhere = spec.helpers.filter(
    (helper) =>
      helper !== taker && spec.takers[helper]?.options.some((option) => option.name === key),
  )
  const no = `${called(spec, taker)} has no ${key} prop`
  if (elsewhere.length)
    return `${no}; ${elsewhere.join(" and ")} ${elsewhere.length === 1 ? "takes" : "take"} it`
  const meant = suggestions(key, value, declared)
  if (meant.length) return `${no}; did you mean ${meant.join(" or ")}?`
  const parts = declared.map((option) => option.name).filter((name) => name.endsWith("Attributes"))
  const where = tags.map((tag) => `<${tag}>`).join(" or ")
  return `${no}, and ${key} is no attribute of ${where}; pass it as data-* or aria-*${parts.length ? `, or in ${parts.join(" or ")}` : ""}`
}

/**
 * [options, attributes]: every option the helper takes, checked or defaulted, and what is left,
 * which goes on the element it declares. A leftover that is no attribute of that element raises.
 */
export function parse(component: string, taker: string, passed: object): [Options, Attrs] {
  const props = passed as Attrs
  const spec =
    specs[component] ??
    ((): never => {
      throw new TypeError(`No component ${component}`)
    })()
  const declared =
    spec.takers[taker] ??
    ((): never => {
      throw new TypeError(`${component} has no ${taker}`)
    })()
  for (const gone of spec.removed)
    if (given(gone, props))
      throw new TypeError(
        `${called(spec, taker)}: ${written(gone)} was removed in ${gone.version}; ${gone.instead}`,
      )
  const options: Options = {}
  for (const option of declared.options) {
    if (option.required && props[option.name] == null && !(option.allowNil && option.name in props))
      throw new TypeError(`${called(spec, taker)} needs the ${option.name} prop`)
    let value = props[option.name]
    if (value == null && !(option.allowNil && option.name in props)) {
      const fallback = option.default
      value =
        fallback !== null && typeof fallback === "object" && "t" in fallback
          ? t(fallback.t, fallback.with)
          : fallback
    }
    options[option.name] = check(option, value, spec, taker)
  }
  const taken = new Set(declared.options.map((option) => option.name))
  const rest = Object.fromEntries(Object.entries(props).filter(([key]) => !taken.has(key)))
  const element =
    declared.element ??
    ((): never => {
      throw new TypeError(`${called(spec, taker)} declares no element`)
    })()
  const tags =
    element.option && typeof options[element.option] === "string"
      ? [...new Set([...element.tags, options[element.option] as string])]
      : element.tags
  for (const key of Object.keys(rest))
    if (!isAttribute(key, tags, element.via))
      throw new TypeError(unknownMessage(key, rest[key], spec, taker, tags))
  return [options, rest]
}
