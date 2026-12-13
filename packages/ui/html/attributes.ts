// Attributes as the Ruby helpers merge them (lc_attributes) and Rails writes them (tag): the caller's
// win, classes and token lists add up, `required` is merged last, data: and aria: are hashes.
import { Html } from "./jsx.ts"

/** An attribute's value; null and undefined mean none. */
export type Value = unknown
/** Attributes by name, with data and aria as hashes (or written out as data-* and aria-*). */
export interface Attrs {
  [name: string]: Value
}

const TOKEN_LISTS = [
  ["data", "controller"],
  ["data", "action"],
  ["aria", "describedby"],
  ["aria", "labelledby"],
  ["aria", "controls"],
] as const
const ADDITIVE = new Set(["class", "data", "aria", "style", "rel"])
const PLAIN_HASHES = new Set(["data", "aria", "class", "params"])
// Rails' boolean attributes: true writes name="name", false writes nothing.
const BOOLEAN = new Set(
  "allowfullscreen allowpaymentrequest async autofocus autoplay checked compact controls declare default defaultchecked defaultmuted defaultselected defer disabled enabled formnovalidate hidden indeterminate inert ismap itemscope loop multiple muted nohref nomodule noresize noshade novalidate nowrap open pauseonexit playsinline readonly required reversed scoped seamless selected sortable truespeed typemustmatch visible".split(
    " ",
  ),
)

const isHash = (value: unknown): value is Attrs =>
  typeof value === "object" && value !== null && !Array.isArray(value) && !(value instanceof Html)
const blank = (value: unknown) =>
  value == null || value === false || (typeof value === "string" && value.trim() === "")

/** "a b" and ["a", "b"] and { b: true } as a list of tokens. */
function tokens(value: unknown): string[] {
  if (blank(value)) return []
  if (Array.isArray(value)) return value.flatMap(tokens)
  if (isHash(value))
    return Object.entries(value)
      .filter(([, on]) => on)
      .flatMap(([name]) => tokens(name))
  return String(value).split(/\s+/).filter(Boolean)
}

/** Rails' class_names: the classes of its arguments, once each, or null for none. */
export function classNames(...values: unknown[]): string | null {
  return [...new Set(tokens(values))].join(" ") || null
}

/** "lc-button lc-button--secondary lc-button--sm": the root class and one class per modifier. */
export function lcClass(root: string, ...modifiers: unknown[]): string {
  const names = modifiers
    .flat(Infinity)
    .filter((modifier) => modifier != null && modifier !== false && modifier !== "")
  return [
    root,
    ...names.map((modifier) => `${root}--${String(modifier).replaceAll("_", "-")}`),
  ].join(" ")
}

/** data-foo and aria-foo written out move into the data: and aria: hashes, as Ruby's lc_normalize_attributes does. */
export function normalizeAttributes(attributes: Attrs): Attrs {
  const out: Attrs = { ...attributes }
  for (const prefix of ["data", "aria"]) {
    const given = out[prefix]
    let values: Attrs | undefined = isHash(given)
      ? Object.fromEntries(
          Object.entries(given).map(([key, value]) => [key.replaceAll("-", "_"), value]),
        )
      : undefined
    for (const key of Object.keys(out)) {
      if (!key.startsWith(`${prefix}-`)) continue
      values ??= {}
      values[key.slice(prefix.length + 1).replaceAll("-", "_")] = out[key]
      delete out[key]
    }
    if (values) out[prefix] = values
  }
  for (const [key, value] of Object.entries(out))
    if (isHash(value) && !PLAIN_HASHES.has(key))
      throw new TypeError(`${key}: takes no hash; a part's attributes are ${key}_attributes:`)
  return out
}

/**
 * A component's attributes with the caller's. The caller's win, except: classes add up (the
 * component's first), token lists such as data-controller and aria-describedby join, and styles
 * join. `required` is what the component needs to work, merged last so a caller can't undo it.
 */
export function merge(
  defaults: Attrs,
  attributes: Attrs = {},
  required?: Attrs,
  lists: readonly (readonly [string, string])[] = TOKEN_LISTS,
): Attrs {
  if (required)
    return merge(
      merge(defaults, attributes),
      required,
      undefined,
      lists.filter(([group]) => group === "data"),
    )
  const base = normalizeAttributes(defaults)
  const given = Object.fromEntries(
    Object.entries(normalizeAttributes(attributes)).filter(
      ([key, value]) => !(value == null && ADDITIVE.has(key)),
    ),
  )
  const merged: Attrs = { ...base, ...given }
  for (const key of ["data", "aria"]) {
    const [first, second] = [base[key], given[key]]
    if (isHash(first) && isHash(second)) merged[key] = { ...first, ...second }
  }
  for (const [group, key] of lists) {
    const list = [
      (base[group] as Attrs | undefined)?.[key],
      (given[group] as Attrs | undefined)?.[key],
    ]
    if (list.every((value) => !blank(value)))
      (merged[group] as Attrs)[key] = [
        ...new Set(list.join(" ").split(/\s+/).filter(Boolean)),
      ].join(" ")
  }
  for (const key of ["class", "rel"])
    if (base[key] && given[key]) merged[key] = classNames(base[key], given[key])
  const styles = [base.style, given.style].map((style) =>
    String(style ?? "")
      .trim()
      .replace(/;$/, ""),
  )
  if (!blank(base.style) && !blank(given.style)) merged.style = styles.join("; ")
  return merged
}

const text = (value: unknown): string =>
  Array.isArray(value)
    ? value.filter((item) => item != null && item !== false && item !== "").join(" ")
    : isHash(value)
      ? JSON.stringify(value)
      : String(value)

/** Attributes as Rails' tag writes them: data and aria hashes as data-* and aria-*, a nil skipped, a boolean attribute its own name. */
export function flat(attributes: Attrs): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(attributes)) {
    if (value == null) continue
    if ((key === "data" || key === "aria") && isHash(value)) {
      for (const [name, inner] of Object.entries(value))
        if (inner != null) out[`${key}-${name.replaceAll("_", "-")}`] = text(inner)
    } else if (BOOLEAN.has(key)) {
      if (value !== false && value !== "false") out[key] = key
    } else {
      out[key] = text(value)
    }
  }
  return out
}

/** The merged attributes of an element, ready to spread: <span {...attributes(defaults, given)}>. */
export const attributes = (
  defaults: Attrs,
  given: Attrs = {},
  required?: Attrs,
): Record<string, string> => flat(merge(defaults, given, required))
