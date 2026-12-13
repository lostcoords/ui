// Writes generated/components.ts: one tsf component for each helper the core exports, found from
// the helpers of spec/ (the core's generated signatures) and the functions of @lostcoords/ui/html.
// A helper lc_button_link_to is the component LcButtonLinkTo, wrapping the core's lcButtonLinkTo.
// Run it again after the core gains components: `bun packages/ui-tsf/generate.ts`.
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import * as core from "@lostcoords/ui/html"
import { viaOptions } from "../ui/html/generated/html.ts"
import { signatures } from "../ui/html/generated/signatures.ts"
import { specs } from "../ui/html/generated/specs.ts"

const camel = (helper: string) => helper.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase())
const pascal = (helper: string) => camel(`_${helper}`)
const exports = core as Record<string, unknown>

/** The core's function for a helper: lc_button is lcButton. */
const functionOf = (helper: string) => (typeof exports[camel(helper)] === "function" ? camel(helper) : undefined)

const components = join(import.meta.dir, "../ui/html/components")
const sources = readdirSync(components)
  .filter((file) => file.endsWith(".tsx"))
  .map((file) => readFileSync(join(components, file), "utf8"))
  .join("\n")

/** What a core function is declared to return: a component returns Html, a function to spread returns attributes. */
function returnsHtml(name: string): boolean {
  const declared = new RegExp(`export function ${name}\\b[\\s\\S]*?\\)\\s*:\\s*([^\\n{]+?)\\s*\\{\\n`).exec(sources)
  return declared?.[1] === "Html"
}

/** A part that is another helper: dock.nav takes lc_nav_list's options. */
const PART_HELPERS: Record<string, string[]> = { lc_dock: ["lc_nav_list"] }

/** The snake_case option names, with an underscore, of a helper's component and its parts. */
function optionNames(helper: string): string[] {
  const spec = Object.values(specs).find((candidate) => candidate.helpers.includes(helper))
  const names = new Set<string>(signatures[helper] ?? [])
  for (const taker of Object.values(spec?.takers ?? {}))
    for (const option of taker.options) names.add(option.name)
  for (const part of PART_HELPERS[helper] ?? []) for (const name of optionNames(part)) names.add(name)
  for (const via of spec?.takers[helper]?.element?.via ?? [])
    for (const name of viaOptions[via] ?? []) names.add(name)
  return [...names].filter((name) => name.includes("_")).sort()
}

export function generate(): string {
  const helpers = Object.keys(signatures).filter(functionOf).sort()
  const lines = [
    "// Written by packages/ui-tsf/generate.ts from the helpers of spec/ and the functions of @lostcoords/ui/html: do not edit.",
    'import * as core from "@lostcoords/ui/html"',
    'import { wrap, wrapAttributes } from "../wrap.ts"',
    "",
    ...helpers.map((helper) => {
      const names = optionNames(helper)
      const rest = names.length ? `, ${JSON.stringify(names)}` : ""
      return returnsHtml(functionOf(helper) as string)
        ? `export const ${pascal(helper)} = wrap(core.${functionOf(helper)}${rest})`
        : `export const ${functionOf(helper)} = wrapAttributes(core.${functionOf(helper)}${rest})`
    }),
    "",
  ]
  return lines.join("\n")
}

if (import.meta.main) await Bun.write(join(import.meta.dir, "generated/components.ts"), generate())
