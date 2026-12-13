/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { type Attrs, attributes, lcClass } from "../attributes.ts"
import type { TocProps } from "../generated/types.ts"
import { type Child, type Html, h, raw, render } from "../jsx.ts"
import { parse } from "../spec.ts"
import { lcLabel, linkTo } from "../support.tsx"

type Lazy = Child | ((builder?: never) => Child)

/** The builder lc_toc yields: `toc.link`. */
export class TocBuilder {
  readonly signatures = { link: ["label", "url"] }

  /** An entry; a block replaces the text, as in `toc.link("#usage") { … }`. */
  link = (props: Attrs & { label?: Child; url?: string }, block?: Lazy): Html => {
    const { label, url: given, ...options } = props
    const [{ indent }, rest] = parse("toc", "link", options)
    const url = (block !== undefined ? label : given) as string
    if (block === undefined) lcLabel(label, "label")
    if (!/#./.test(String(url ?? "")))
      throw new TypeError('toc link needs an anchor URL, such as "#usage"')
    const defaults = { data: { slot: "toc-link", indent: indent ? true : null } }
    const content = block !== undefined ? (typeof block === "function" ? block() : block) : label
    return <li data-slot="toc-item">{linkTo(content as Child, url, attributes(defaults, rest))}</li>
  }
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
}
const text = (html: string) =>
  html
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, dec, hex, name) =>
      dec
        ? String.fromCodePoint(Number(dec))
        : hex
          ? String.fromCodePoint(Number.parseInt(hex, 16))
          : (ENTITIES[name] ?? all),
    )
    .trim()

/** The headings with an id of the levels, in the order of the page: [level, id, text]. */
function headingsOf(html: string, levels: number[]): [number, string, string][] {
  const found: [number, string, string][] = []
  for (const match of html.matchAll(/<h([1-6])\b([^>]*)>([\s\S]*?)<\/h\1>/gi)) {
    const level = Number(match[1])
    const id = /\bid\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(match[2] as string)
    if (levels.includes(level) && id)
      found.push([level, (id[1] ?? id[2]) as string, text(match[3] as string)])
  }
  return found
}

/** An "On this page" list that marks the section the reader has scrolled to with aria-current="location". */
export function lcToc(props: TocProps, content?: Child | ((builder: TocBuilder) => Child)): Html {
  const [
    { label, orientation, headings, levels: given, scroller, list_attributes: listAttributes },
    rest,
  ] = parse("toc", "lc_toc", props)
  lcLabel(label, "label")
  if (headings && content !== undefined)
    throw new TypeError("lc_toc takes headings: or a block, not both")
  if (!headings && content === undefined) throw new TypeError("lc_toc needs headings: or a block")
  const range = (given as { range?: [number, number] })?.range
  const levels: number[] = range
    ? Array.from({ length: range[1] - range[0] + 1 }, (_, index) => range[0] + index)
    : ([] as number[]).concat(given as number[])
  if (!levels.length || !levels.every((level) => level >= 1 && level <= 6))
    throw new TypeError("levels must be heading levels from 1 to 6")

  const toc = new TocBuilder()
  const links =
    content !== undefined
      ? typeof content === "function"
        ? content(toc)
        : content
      : headingsOf(typeof headings === "string" ? headings : render(headings as Child), levels).map(
          ([level, id, title]) =>
            toc.link({ label: title, url: `#${id}`, indent: level > Math.min(...levels) }),
        )
  if (scroller != null) lcLabel(scroller, "scroller")
  return (
    <nav
      {...attributes(
        {
          class: lcClass("lc-toc", orientation === "horizontal" ? "horizontal" : null),
          aria: { label },
          data: {
            slot: "toc",
            controller: "lc-toc",
            lc_toc_scroller: scroller,
            lc_toc_orientation: orientation === "horizontal" ? "horizontal" : null,
          },
        },
        rest,
      )}
    >
      <span aria-hidden="true" data-slot="toc-indicator" />
      <ul {...attributes({ role: "list" }, listAttributes)}>{links}</ul>
    </nav>
  )
}
