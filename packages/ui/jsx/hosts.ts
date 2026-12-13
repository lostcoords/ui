// What the two hosts write differently for one call, and the rest they share (the `hosts:` of
// spec/components, as generated/tables.ts): Turbo's `<turbo-frame src loading>` is htmx's
// `<div hx-get hx-trigger hx-swap>`. A conformance test compares the markup the renderers share,
// with each host's own attributes taken out of both. Turbo's element is renamed whichever renderer wrote it
// (an element Turbo has no htmx twin for, such as the combobox's results, is the same on both sides).
import { hostMarkup } from "./generated/tables.ts"

const ELEMENT = /^(\s*)<(\/?)([a-z][a-z0-9-]*)((?: [^\s=]+="[^"]*")*)>$/

/**
 * Normalized HTML (see normalize) with what only one host writes taken out: Turbo's element becomes
 * htmx's and loses Turbo's attributes, and what TypeScript writes for htmx loses its attributes.
 * Each is held apart by the unit tests of its own host.
 */
export function shared(html: string, writer: "rails" | "typescript"): string {
  const own: readonly string[] = hostMarkup.turbo
  const theirs: readonly string[] = hostMarkup.htmx
  return html
    .split("\n")
    .map((line) => {
      const parts = ELEMENT.exec(line)
      if (!parts) return line
      const [, pad, slash, tag, attributes] = parts as unknown as [
        string,
        string,
        string,
        string,
        string,
      ]
      const turbo = tag in hostMarkup.tags
      const dropped = [...(turbo ? own : []), ...(writer === "typescript" ? theirs : [])]
      const kept = attributes.replace(/ ([^\s=]+)="[^"]*"/g, (whole, name: string) =>
        dropped.includes(name) ? "" : whole,
      )
      const written = turbo ? (hostMarkup.tags as Record<string, string>)[tag] : tag
      return `${pad}<${slash}${written}${slash ? "" : kept}>`
    })
    .join("\n")
}
