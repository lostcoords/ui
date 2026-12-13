// A string-rendering JSX runtime: an element is HTML text, never a tree. Components are written with
// the classic transform, so the pragma travels with the file and a consumer's own tsconfig (tsf, Astro,
// Hono) cannot change it:
//
//   /** @jsx h */
//   import { h } from "../jsx.ts"

/** A part in the output before its component has placed it: a token (a comment) stands for it, by the marker it came from. */
export const orphans = new WeakMap<object, { token: string; message: string }>()
export const pending = new Map<string, Html>()
const TOKEN = /<!--lc-part:\d+-->/g

/**
 * The marker every Html of every JSX runtime that works with this kit carries: a property keyed by the registered
 * symbol `Symbol.for("lostcoords.html")` whose value is the HTML text, to be written as it is. A runtime that
 * honours it (tsf's does) inserts such a child unescaped, and this one does the same for a child of another
 * runtime's, so a component of either is a child of the other. It is the one place the contract is written.
 */
export const SAFE: unique symbol = Symbol.for("lostcoords.html") as never

const checked = (html: Html): string =>
  orphans.get(html)?.token ?? (html as { [SAFE]: string })[SAFE]

/** HTML that is safe to put in a page as it is. Text is escaped; an Html is not. */
export class Html {
  constructor(readonly value: string) {}

  /** The marker (see SAFE): the text to write as it is. */
  get [SAFE](): string {
    return this.value
  }

  /** Any Html that carries the marker, of this runtime or another's. */
  static [Symbol.hasInstance](candidate: unknown): boolean {
    return (
      typeof candidate === "object" &&
      candidate !== null &&
      typeof (candidate as { [SAFE]?: unknown })[SAFE] === "string"
    )
  }

  toString(): string {
    const value = checked(this)
    for (const token of value.match(TOKEN) ?? []) {
      const marker = pending.get(token)
      if (marker) throw new TypeError(orphans.get(marker)?.message)
    }
    return value
  }
}

/** No markup: what a part that only records itself returns. */
export const nothing = new Html("")

/** What an element can hold: text is escaped, Html is written as it is, and nothing is skipped. */
export type Child = Html | string | number | bigint | boolean | null | undefined | readonly Child[]

const VOID = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "source",
  "track",
  "wbr",
])
const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}

/** Trusted HTML, such as rendered Markdown. Never pass user input. */
export const raw = (html: string): Html => new Html(html)

/** Text as HTML, in content and in attribute values. */
export const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (character) => ESCAPES[character] as string)

/** Children as HTML text. */
export function render(child: Child): string {
  if (child instanceof Html) return checked(child)
  if (typeof child === "string") return escapeHtml(child)
  if (typeof child === "number" || typeof child === "bigint") return String(child)
  if (Array.isArray(child)) return child.map(render).join("")
  return ""
}

// An attribute name of the HTML syntax: no space, quote, `<`, `>`, `/`, `=` or control character.
// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what it refuses.
const NAME = /^[^\s"'<>/=\u0000-\u001f\u007f]+$/

/** Attributes as text: `true` writes the name alone; `false`, `null` and `undefined` write nothing. */
export function renderAttributes(props: Record<string, unknown>): string {
  let out = ""
  for (const [name, value] of Object.entries(props)) {
    if (name === "children" || value === false || value == null) continue
    if (!NAME.test(name))
      throw new TypeError(`${JSON.stringify(name)} is not an HTML attribute name`)
    if (
      typeof value !== "string" &&
      typeof value !== "number" &&
      typeof value !== "bigint" &&
      value !== true
    )
      throw new TypeError(
        `The attribute ${name} takes a string, a number or a boolean, not ${typeof value}`,
      )
    out += value === true ? ` ${name}` : ` ${name}="${escapeHtml(String(value))}"`
  }
  return out
}

/** A function component takes its props, with the children as `children`. */
export type Component<Props = Record<string, unknown>> = (props: Props) => Html

/** What the compiler calls for each JSX element: `<p class="x">hi</p>` is `h("p", { class: "x" }, "hi")`. */
export function h(
  type: string | Component<never>,
  props: Record<string, unknown> | null,
  ...children: Child[]
): Html {
  const given = props ?? {}
  const content = children.length > 1 ? children : children[0]
  if (typeof type === "function")
    return (type as Component)(children.length ? { ...given, children: content } : given)
  const attributes = renderAttributes(given)
  if (!VOID.has(type)) return new Html(`<${type}${attributes}>${render(content)}</${type}>`)
  if (render(content)) throw new TypeError(`<${type}> is a void element and takes no children`)
  return new Html(`<${type}${attributes}>`)
}

/** Children with no element around them: `<>{a}{b}</>`. */
export const Fragment = ({ children }: { children?: Child }): Html => new Html(render(children))

// The JSX types the compiler reads from the factory: any element, any attribute.
export namespace h {
  export namespace JSX {
    export type Element = Html
    export interface ElementChildrenAttribute {
      children: unknown
    }
    export interface IntrinsicElements {
      [tag: string]: Record<string, unknown>
    }
  }
}
