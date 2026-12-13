// Cases.normalize (lib/lostcoords/ui/cases.rb) in TypeScript: the form every implementation's HTML is
// compared in. Elements one per line, indented by depth, attributes sorted and double-quoted, text with
// its whitespace collapsed, no comments, void elements unclosed, random ids masked. The lists are
// spec/cases/normalize.yml's, as generated/tables.ts.
import { randomIds, voidElements } from "./generated/tables.ts"

const RANDOM = new RegExp(
  `\\b(${randomIds.prefixes.join("|")})-[A-Za-z0-9]{${randomIds.length}}\\b|\\b(${randomIds.counters.join("|")})-\\d+(?!\\d)`,
  "g",
)
const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
}

const decode = (text: string) =>
  text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (whole, hex, decimal, name) =>
    hex
      ? String.fromCodePoint(Number.parseInt(hex, 16))
      : decimal
        ? String.fromCodePoint(Number(decimal))
        : (NAMED[name.toLowerCase()] ?? whole),
  )
const escapeHtml = (text: string, attribute: boolean) => {
  const safe = text.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  return attribute ? safe.replaceAll('"', "&quot;") : safe.replaceAll(">", "&gt;")
}

interface Element {
  tag: string
  attributes: [string, string][]
  children: (Element | string)[]
}

function parse(html: string): (Element | string)[] {
  const root: Element = { tag: "", attributes: [], children: [] }
  const stack = [root]
  const top = () => stack[stack.length - 1] as Element
  const pattern =
    /<!--[\s\S]*?-->|<\/([a-zA-Z][^\s>]*)\s*>|<([a-zA-Z][^\s/>]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>|([^<]+|<)/g
  for (const [whole, closing, opening, attributes, text] of html.matchAll(pattern) as Iterable<
    string[]
  >) {
    if (whole?.startsWith("<!--")) continue
    if (text) top().children.push(decode(text))
    else if (closing) {
      const index = stack.findLastIndex((element) => element.tag === closing.toLowerCase())
      if (index > 0) stack.length = index
    } else if (opening) {
      const element: Element = { tag: opening.toLowerCase(), attributes: [], children: [] }
      for (const [, name, quoted, single, bare] of (attributes ?? "").matchAll(
        /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g,
      ) as Iterable<string[]>)
        element.attributes.push([
          (name as string).toLowerCase(),
          decode(quoted ?? single ?? bare ?? ""),
        ])
      top().children.push(element)
      // libxml2 reads <path ... /> as closed, whatever the element
      if (!voidElements.has(element.tag) && !whole?.endsWith("/>")) stack.push(element)
    }
  }
  return root.children
}

function walk(node: Element | string, depth: number, lines: string[]) {
  const pad = "  ".repeat(depth)
  if (typeof node === "string") {
    const text = node
      .replace(/[ \t\r\n\f\v]+/g, " ")
      .replace(/^[ \t\r\n\f\v\0]+|[ \t\r\n\f\v\0]+$/g, "")
    if (text) lines.push(`${pad}${escapeHtml(text, false)}`)
    return
  }
  const attributes = [...node.attributes]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([name, value]) => ` ${name}="${escapeHtml(value, true)}"`)
  lines.push(`${pad}<${node.tag}${attributes.join("")}>`)
  if (voidElements.has(node.tag)) return
  for (const child of node.children) walk(child, depth + 1, lines)
  lines.push(`${pad}</${node.tag}>`)
}

/** HTML as the cases hold it. */
export function normalize(html: string): string {
  const lines: string[] = []
  for (const node of parse(html)) walk(node, 0, lines)
  return `${lines.join("\n").replace(RANDOM, (_, prefix, counter) => `${prefix ?? counter}-RANDOM`)}\n`
}
