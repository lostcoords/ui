// The validator: what Component#parse does in Ruby, over the data bin/spec --generate writes from
// spec/components. A helper parses its props into its options (checked, defaulted) and the rest,
// which are HTML attributes of the element they land on; anything else raises, naming what was likely meant.
import type { Attrs } from "./attributes.ts"
import type { ElementAttribute, GlobalAttribute, ViaOption } from "./generated/attributes.ts"
import {
  ariaNames,
  elementAttributes,
  globalAttributes,
  viaOptions,
  vocabulary,
} from "./generated/html.ts"
import { specs } from "./generated/specs.ts"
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
} & { [K in `data-${string}` | `aria-${string}` | `hx-${string}`]?: unknown }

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
export interface ComponentSpec {
  helpers: string[]
  takers: Record<
    string,
    {
      element: { tags: string[]; option: string | null; via: string[] } | null
      options: OptionSpec[]
    }
  >
  removed: Retired[]
  deprecated: Retired[]
}

/** A TypeError that also knows how TSX says it: `message` is the helper's wording (Ruby's), `tsx` the component's. */
export class KitError extends TypeError {
  constructor(
    message: string,
    readonly tsx: string,
  ) {
    super(message)
  }
}

/** How a message names a helper and its options: lc_button and icon_position: "end", or LcButton and iconPosition="end". */
interface Voice {
  helper(name: string): string
  prop(name: string, value?: unknown): string
}
const camel = (name: string) => name.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase())
const pascal = (name: string) => camel(`_${name}`)
const rubyVoice: Voice = {
  helper: (name) => name,
  prop: (name, value) => (value === undefined ? `${name}:` : `${name}: ${inspect(value)}`),
}
const tsxVoice: Voice = {
  helper: pascal,
  prop: (name, value) =>
    value === undefined
      ? camel(name)
      : typeof value === "string"
        ? `${camel(name)}=${JSON.stringify(value)}`
        : `${camel(name)}={${inspect(value)}}`,
}
const raise = (message: (voice: Voice) => string): never => {
  throw new KitError(message(rubyVoice), message(tsxVoice))
}

/** A hint written in Ruby (`use variant: :card`) as TSX would write it (`use variant="card"`). */
export function respell(text: string): string {
  return text
    .replace(/\blc_\w+/g, pascal)
    .replace(
      /\b([a-z]\w*): :(\w+)/g,
      (_, name: string, symbol: string) => `${camel(name)}="${symbol}"`,
    )
    .replace(
      /\b([a-z]\w*): (true|false)\b/g,
      (_, name: string, flag: string) => `${camel(name)}={${flag}}`,
    )
    .replace(/\b([a-z]\w*):(?=\s|$|[,;)])/g, (_, name: string) => camel(name))
    .replace(/\b[a-z]+(?:_[a-z0-9]+)+\b/g, camel)
}

/** The options of a helper, checked and defaulted. */
export type Options = Record<string, any>

const warned = new Set<string>()
/** Deprecation warnings go to console.warn once each; tests silence them with quiet. */
export const state = { quiet: false }

const inspect = (value: unknown): string =>
  value instanceof Html ? "html" : (JSON.stringify(value) ?? String(value))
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

/** The name the error uses for a helper or one of its parts: lc_button, or lc_nav_list's link. */
const called = (spec: ComponentSpec, taker: string, voice: Voice): string =>
  spec.helpers.includes(taker)
    ? voice.helper(taker)
    : `${voice.helper(spec.helpers[0] as string)}'s ${taker}`

function check(option: OptionSpec, value: unknown, spec: ComponentSpec, taker: string): unknown {
  if (!option.values && !option.flag) return value
  if (value == null && (option.default == null || option.allowNil)) return value
  if (option.flag && (value === true || value === false || value == null)) return value === true
  const allowed = option.values ?? []
  if (allowed.some((candidate) => matches(candidate, value))) return value
  return raise(
    (voice) =>
      `Invalid ${option.name}: ${inspect(value)} for ${called(spec, taker, voice)}. Expected one of: ${allowed.map(describe).join(", ")}`,
  )
}

const written = (retired: Retired) =>
  `${retired.name}:${retired.value ? ` "${retired.value}"` : ""}`
const given = (retired: Retired, props: Attrs) =>
  retired.name in props &&
  (retired.value === undefined || String(props[retired.name]) === retired.value)

/** Whether key is an attribute of one of tags: global, the element's own, data and aria, a hyphenated name, or an option of a helper they pass through. */
export function isAttribute(key: string, tags: readonly string[], via: readonly string[]): boolean {
  const name = key.toLowerCase()
  if (
    name.includes("-") ||
    globalAttributes.has(name) ||
    tags.some((tag) => elementAttributes[tag]?.has(name)) ||
    via.some((helper) => viaOptions[helper]?.has(name))
  )
    return true
  return via.some((helper) => {
    const owner = owners.get(helper)
    const inner = owner && specs[owner]?.takers[helper]
    return inner
      ? inner.options.some((option) => option.name === name) ||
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

type Hint = (voice: Voice) => string

/** The declared options key likely meant: a part's attributes, one whose values hold the value given, one of the same vocabulary, the ARIA state of that name, or one spelled close to it. */
function suggestions(key: string, value: unknown, declared: OptionSpec[]): Hint[] {
  const option =
    (name: string, given?: unknown): Hint =>
    (voice) =>
      voice.prop(name, given)
  const part = declared.find((candidate) => candidate.name === `${key}_attributes`)
  if (part && typeof value === "object" && value !== null && !Array.isArray(value))
    return [option(part.name)]
  if (typeof value === "string") {
    const byValue = declared.filter(
      (candidate) => !candidate.flag && candidate.values?.includes(value),
    )
    if (byValue.length) return byValue.map((candidate) => option(candidate.name, value))
  }
  const names = declared.map((candidate) => candidate.name)
  const snake = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
  if (snake !== key && names.includes(snake)) return [option(snake)]
  const synonyms = vocabulary
    .filter((group) => group.includes(key))
    .flat()
    .filter((name) => names.includes(name))
  if (synonyms.length) return synonyms.map((name) => option(name))
  if (ariaNames.has(key))
    return [
      (voice) =>
        voice === rubyVoice
          ? `aria: { ${key}: ${inspect(value)} }`
          : tsxVoice.prop(`aria-${key}`, value === undefined ? true : value),
    ]
  return names
    .filter((name) => distance(snake, name) <= Math.max(1, Math.floor(key.length / 4)))
    .map((name) => option(name))
}

function unknownMessage(
  key: string,
  value: unknown,
  spec: ComponentSpec,
  taker: string,
  tags: string[],
): (voice: Voice) => string {
  const declared = spec.takers[taker]?.options ?? []
  const elsewhere = spec.helpers.filter(
    (helper) =>
      helper !== taker && spec.takers[helper]?.options.some((option) => option.name === key),
  )
  const meant = elsewhere.length ? [] : suggestions(key, value, declared)
  const parts = declared
    .map((option) => option.name)
    .filter((option) => option.endsWith("_attributes"))
  return (voice) => {
    const name = called(spec, taker, voice)
    const no = `${name} has no ${voice === rubyVoice ? `${key}: option` : `${camel(key)} prop`}`
    if (elsewhere.length)
      return `${no}; ${elsewhere.map(voice.helper).join(" and ")} ${elsewhere.length === 1 ? "takes" : "take"} it`
    if (meant.length) return `${no}; did you mean ${meant.map((hint) => hint(voice)).join(" or ")}?`
    const where = tags.map((tag) => `<${tag}>`).join(" or ")
    const passIt =
      voice === rubyVoice
        ? `pass it as data: or aria:${parts.length ? `, or in ${parts.map((part) => `${part}:`).join(" or ")}` : ""}`
        : `pass it as data-* or aria-*${parts.length ? `, or in ${parts.map(camel).join(" or ")}` : ""}`
    return `${no}, and ${key} is no attribute of ${where}; ${passIt}`
  }
}

/**
 * [options, attributes]: every option the helper takes, checked or defaulted, and what is left,
 * which goes on the element it declares. A leftover that is no attribute of that element raises.
 */
export function parse(component: string, taker: string, props: Attrs): [Options, Attrs] {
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
      raise((voice) =>
        voice === rubyVoice
          ? `${written(gone)} was removed in ${gone.version}; ${gone.instead}`
          : `${called(spec, taker, voice)}: ${voice.prop(gone.name, gone.value)} was removed in ${gone.version}; ${respell(gone.instead)}`,
      )
  for (const old of spec.deprecated) {
    const message = `${taker} ${written(old)} is deprecated and goes in ${old.version}; ${old.instead}`
    if (given(old, props) && !state.quiet && !warned.has(message)) {
      console.warn(message)
      warned.add(message)
    }
  }
  const options: Options = {}
  for (const option of declared.options) {
    if (option.required && props[option.name] == null)
      raise((voice) =>
        voice === rubyVoice
          ? `missing keyword: :${option.name}`
          : `${called(spec, taker, voice)} needs the ${camel(option.name)} prop`,
      )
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
      throw new TypeError(`${called(spec, taker, rubyVoice)} declares no element`)
    })()
  const tags =
    element.option && typeof options[element.option] === "string"
      ? [...new Set([...element.tags, options[element.option] as string])]
      : element.tags
  for (const key of Object.keys(rest))
    if (!isAttribute(key, tags, element.via))
      raise(unknownMessage(key, rest[key], spec, taker, tags))
  return [options, rest]
}
