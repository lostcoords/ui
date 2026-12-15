/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
import { attributes, lcClass } from "../attributes.ts"
import type { LcTocLinkProps, LcTocProps } from "../generated/types.ts"
import { type Child, type Html, h, raw, render } from "../jsx.ts"
import { parse } from "../spec.ts"
import { collect, lcLabel, linkTo, part, scoped } from "../support.tsx"

/** What LcToc collects: its Link parts. An entry's children are the text, or content of your own. */
const tocParts = {
  Link: ({ children, url, ...props }: LcTocLinkProps): Html => {
    const [{ indent }, rest] = parse("toc", "Link", props)
    lcLabel(render(children), "children")
    if (!/#./.test(String(url ?? "")))
      throw new TypeError('LcToc: a Link needs an anchor url, such as "#usage"')
    const defaults = { data: { slot: "toc-link", indent: indent ? true : null } }
    return (
      <li data-slot="toc-item">{linkTo(children, url as string, attributes(defaults, rest))}</li>
    )
  },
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

const HEADING_ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\u0060]+)))?/g

/** The headings with an id of the levels, in the order of the page: [level, id, text]. */
function headingsOf(html: string, levels: number[]): [number, string, string][] {
  const found: [number, string, string][] = []
  for (const match of html.matchAll(/<h([1-6])\b([^>]*)>([\s\S]*?)<\/h\1>/gi)) {
    const level = Number(match[1])
    const id = [...(match[2] as string).matchAll(HEADING_ATTRIBUTE)].find(
      (attribute) => attribute[1]?.toLowerCase() === "id",
    )
    const anchor = id?.[2] ?? id?.[3] ?? id?.[4]
    if (levels.includes(level) && anchor != null)
      found.push([level, anchor, text(match[3] as string)])
  }
  return found
}

/** An "On this page" list, its entries written `<LcToc.Link>`, that marks the section the reader has scrolled to with aria-current="location". */
function Toc({ children, ...props }: LcTocProps): Html {
  const [{ label, orientation, headings, levels: given, scroller, listAttributes }, rest] = parse(
    "toc",
    "LcToc",
    props,
  )
  lcLabel(label, "label")
  if (headings && children !== undefined)
    throw new TypeError("LcToc takes headings or children, not both")
  if (!headings && children === undefined) throw new TypeError("LcToc needs headings or children")
  const range = (given as { range?: [number, number] })?.range
  const levels: number[] = range
    ? Array.from({ length: range[1] - range[0] + 1 }, (_, index) => range[0] + index)
    : ([] as number[]).concat(given as number[])
  if (!levels.length || !levels.every((level) => level >= 1 && level <= 6))
    throw new TypeError("LcToc: levels must be heading levels from 1 to 6")

  const links =
    children !== undefined
      ? collect(children, "LcToc", tocParts).all
      : headingsOf(typeof headings === "string" ? headings : render(headings as Child), levels).map(
          ([level, id, title]) =>
            tocParts.Link({
              url: `#${id}`,
              indent: level > Math.min(...levels),
              children: title,
            }),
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

export const LcToc = Object.assign(scoped(Toc), { Link: part<LcTocLinkProps>("LcToc", "Link") })
