// Each case of spec/cases is rendered through the TypeScript function and compared with the HTML Ruby
// wrote for it (spec/cases/expected). A component is ported when every one of its cases passes.
import { describe, expect, test } from "bun:test"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { signatures } from "./generated/signatures.ts"
import { specs } from "./generated/specs.ts"
import { type Html, raw } from "./jsx.ts"
import { normalize } from "./normalize.ts"

const helpers = (await import("./index.ts")) as unknown as Builder

// What a Rails helper reads from the engine and a server supplies: the emoji catalog's names (English).
const emojiNames = Bun.YAML.parse(
  readFileSync(join(import.meta.dir, "../../../config/emoji_search_names.yml"), "utf8"),
) as Record<string, string>
const host = { emojiName: (emoji: string) => emojiNames[emoji] ?? emoji }

const cases = join(import.meta.dir, "../../../spec/cases")
type Node =
  | string
  | { helper: string; args?: unknown[]; props?: Record<string, unknown>; content?: Content }
  | { part: string; args?: unknown[]; props?: Record<string, unknown>; content?: Content }
type Content = string | Node[]
type Case = {
  name: string
  helper?: string
  args?: unknown[]
  props?: Record<string, unknown>
  content?: Content
}
type Builder = Record<string, (props: Record<string, unknown>, content?: unknown) => Html> & {
  signatures?: Record<string, string[]>
}

const camel = (helper: string) =>
  helper.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase())

/** The props a list of positional arguments make, by the names of the signature; `content` is the block, not a prop. */
function given(
  names: readonly string[],
  args: unknown[] = [],
  props: Record<string, unknown> = {},
  block: boolean,
) {
  const used = block ? names.filter((name) => name !== "content") : names
  const out = { ...props }
  let content: unknown
  args.forEach((value, index) =>
    used[index] === "content"
      ? (content = value)
      : value !== null && (out[used[index] as string] = value),
  )
  return { props: out, content }
}

/** A node of the content: HTML as it is, another helper, or a part called on the builder the helper yields. */
function nodes(content: Content, builder: Builder | undefined): unknown {
  if (typeof content === "string") return raw(content)
  return content.map((node) => {
    if (typeof node === "string") return raw(node)
    const part = "helper" in node ? helpers[camel(node.helper)] : builder?.[node.part]
    const name = "helper" in node ? node.helper : node.part
    if (!part) throw new Error(`There is no ${name}`)
    const call = given(
      ("helper" in node ? signatures[node.helper] : builder?.signatures?.[node.part]) ?? [],
      node.args,
      node.props,
      node.content !== undefined,
    )
    return part(
      call.props,
      node.content === undefined
        ? call.content
        : (inner: Builder) => nodes(node.content as Content, inner),
    )
  })
}

/** A component's module, components/<name>.tsx, or nothing while it is not ported. Loaded one by one, so a file that does not compile fails its own cases only. */
async function load(
  component: string,
): Promise<{ module: Record<string, unknown>; error?: unknown }> {
  try {
    return { module: await import(`./components/${component}.tsx`) }
  } catch (error) {
    return existsSync(join(import.meta.dir, "components", `${component}.tsx`))
      ? { module: {}, error }
      : { module: {} }
  }
}

for (const file of readdirSync(cases)
  .filter((name) => name.endsWith(".yml") && name !== "normalize.yml")
  .sort()) {
  const { component, cases: list } = Bun.YAML.parse(readFileSync(join(cases, file), "utf8")) as {
    component: string
    cases: Case[]
  }
  const spec = specs[component]
  const { module, error } = await load(component)
  describe(component, () => {
    for (const kase of list) {
      const helper = kase.helper ?? spec?.helpers[0]
      const render = helper && module[camel(helper)]
      const run = () => {
        if (error) throw error
        const block = kase.content !== undefined
        const call = given(signatures[helper as string] ?? [], kase.args, kase.props, block)
        const content = block
          ? typeof kase.content === "string"
            ? raw(kase.content)
            : (builder: Builder) => nodes(kase.content as Content, builder)
          : call.content
        const output = (render as (props: unknown, content?: unknown, host?: unknown) => Html)(
          call.props,
          content,
          host,
        )
        const expected = readFileSync(
          join(cases, "expected", `${component}.${kase.name}.html`),
          "utf8",
        )
        expect(normalize(output.toString())).toBe(expected)
      }
      if (typeof render === "function" || error) test(kase.name, run)
      else test.skip(kase.name, run)
    }
  })
}
