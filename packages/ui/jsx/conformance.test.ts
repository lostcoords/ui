// The one conformance runner of the TypeScript renderer: each case of spec/cases is rendered through its component
// and compared with the HTML Ruby wrote for it (spec/cases/expected). A case spells its props as Ruby does, snake_case:
// `camel` below is where they become the components' camelCase, the only place.
import { afterAll, describe, expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { specs } from "./generated/specs.ts"
import { type Html, raw } from "./jsx.ts"
import { normalize } from "./normalize.ts"

const components = (await import("./index.ts")) as unknown as Record<
  string,
  (props: Record<string, unknown>) => Html
>

// What a Rails helper reads from the engine and a server supplies: the emoji catalog's names (English).
const emojiNames = Bun.YAML.parse(
  readFileSync(join(import.meta.dir, "../../../config/emoji_search_names.yml"), "utf8"),
) as Record<string, string>
// The icons an app keeps in app/assets/icons (Icons.app): the docs app's, which the cases may name.
const appIcons = join(import.meta.dir, "../../../test/dummy/app/assets/icons")
const { registerIcons } = await import("./components/icon.tsx")
registerIcons(
  Object.fromEntries(
    readdirSync(appIcons)
      .filter((file) => file.endsWith(".svg"))
      .map((file) => [file.slice(0, -4), readFileSync(join(appIcons, file), "utf8")]),
  ),
)
const { connectHost, resetHost } = await import("./host.ts")
connectHost(() => ({ emojiName: (emoji: string) => emojiNames[emoji] ?? emoji }))
afterAll(resetHost)

const cases = join(import.meta.dir, "../../../spec/cases")
type Content = string | Node[]
type Node =
  | string
  | { helper: string; args?: unknown[]; props?: Record<string, unknown>; content?: Content }
  | { part: string; args?: unknown[]; props?: Record<string, unknown>; content?: Content }
type Case = {
  name: string
  helper?: string
  args?: unknown[]
  props?: Record<string, unknown>
  content?: Content
}
const camel = (name: string) => name.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase())
const pascal = (name: string) => camel(`_${name}`)

/** A taker's spec: a helper's, or a part's in the component that has it, else in any. */
function takerOf(component: string, name: string) {
  return (
    specs[component]?.takers[name] ??
    Object.values(specs).find((spec) => spec.takers[name])?.takers[name]
  )
}

/** The props a case gives: its props camelCased, its positional arguments by the names the spec lists, and its content as children (after the argument that is the children, if there is one). */
function call(
  component: string,
  name: string,
  node: Omit<Case, "name">,
  owner: string,
  within = "",
) {
  const taker = takerOf(component, name)
  const block = node.content !== undefined
  const names = (block && taker?.withBlock) || taker?.arguments || []
  const props = Object.fromEntries(
    Object.entries(node.props ?? {}).map(([key, value]) => [camel(key), value]),
  )
  const children: unknown[] = []
  node.args?.forEach((value, index) => {
    if (names[index] === "children") children.push(value)
    else if (value !== null) props[names[index] as string] = value
  })
  if (block) {
    const content = node.content as Content
    children.push(
      taker?.yields
        ? () => nodes(component, content, owner)
        : nodes(component, content, taker?.partsOf ?? owner, within || name),
    )
  }
  return {
    ...props,
    ...(children.length === 0 ? {} : { children: children.length === 1 ? children[0] : children }),
  }
}

/** A node of the content: HTML as it is, another helper, or a part, which is a static member of the component that owns it. */
function nodes(component: string, content: Content, owner: string, within = ""): unknown {
  if (typeof content === "string") return raw(content)
  return content.map((node) => {
    if (typeof node === "string") return raw(node)
    const isHelper = "helper" in node
    const members = components[owner] as unknown as
      | Record<string, (props: unknown) => Html>
      | undefined
    // A part inside another part may be that part's own (a dock menu's action is MenuAction).
    const own = !isHelper && within ? pascal(`${within}_${node.part}`) : ""
    const name = own && members?.[own] ? own : pascal(isHelper ? node.helper : node.part)
    const part = isHelper ? components[name] : members?.[name]
    if (!part) throw new Error(`There is no ${isHelper ? name : `${owner}.${name}`}`)
    return part(call(component, name, node, isHelper ? name : owner))
  })
}

for (const file of readdirSync(cases)
  .filter((name) => name.endsWith(".yml") && name !== "normalize.yml")
  .sort()) {
  const { component, cases: list } = Bun.YAML.parse(readFileSync(join(cases, file), "utf8")) as {
    component: string
    cases: Case[]
  }
  const spec = specs[component]
  describe(component, () => {
    for (const kase of list) {
      const name = kase.helper ? pascal(kase.helper) : spec?.helpers[0]
      const render = name ? components[name] : undefined
      const run = () => {
        const output = (render as (props: unknown) => Html)(
          call(component, name as string, kase, name as string),
        )
        const expected = readFileSync(
          join(cases, "expected", `${component}.${kase.name}.html`),
          "utf8",
        )
        expect(normalize(output.toString())).toBe(expected)
      }
      if (typeof render === "function") test(kase.name, run)
      else test.skip(kase.name, run)
    }
  })
}

describe("errors", () => {
  const rows = Bun.YAML.parse(
    readFileSync(join(import.meta.dir, "../../../spec/errors.yml"), "utf8"),
  ) as { helper: string; args?: unknown[]; props: Record<string, unknown>; tsx: string }[]
  for (const row of rows) {
    test(`${row.helper} ${JSON.stringify(row.props)} says ${row.tsx}`, () => {
      const name = pascal(row.helper)
      const owner = Object.keys(specs).find((component) => specs[component]?.takers[name]) as string
      expect(() =>
        (components[name] as (props: unknown) => Html)(call(owner, name, row, name)),
      ).toThrow(row.tsx)
    })
  }
})
