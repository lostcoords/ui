// The wrappers against the kit's cases: each case of spec/cases is rendered through the tsf component,
// with its options as camelCase props and its content as tsf's Html, and compared with the HTML Ruby wrote.
// Needs the tsf checkout beside this one (../../../tsf); without it the file is skipped.
import { describe, expect, test } from "bun:test"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { normalize } from "@lostcoords/ui/html"
import { signatures } from "../ui/html/generated/signatures.ts"
import { specs } from "../ui/html/generated/specs.ts"
import { generate } from "./generate.ts"

const cases = join(import.meta.dir, "../../spec/cases")
const hasTsf = existsSync(join(import.meta.dir, "../../../tsf/src/jsx/runtime.ts"))
const camel = (name: string) => name.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase())
const pascal = (helper: string) => camel(`_${helper}`)

test("generated/components.ts is current: run bun packages/ui-tsf/generate.ts", () => {
  expect(readFileSync(join(import.meta.dir, "generated/components.ts"), "utf8")).toBe(generate())
})

describe.skipIf(!hasTsf)("the wrappers", async () => {
  const { raw } = await import("tsf/jsx-runtime")
  const components = (await import("./generated/components.ts")) as unknown as Record<string, (props: any) => { value: string }>
  const { toastEvent, opensDialog, closesDialog, toastOob } = await import("./htmx.ts")
  const { connectFrameworkText, tsfKey, uiMessages } = await import("./text.ts")
  const { translator, t, connectHost } = await import("@lostcoords/ui/html")
  // What the Rails helper reads from the engine's catalog, which a tsf app connects once.
  const emojiNames = Bun.YAML.parse(readFileSync(join(import.meta.dir, "../../config/emoji_search_names.yml"), "utf8")) as Record<string, string>
  connectHost({ emojiName: (emoji) => emojiNames[emoji] ?? emoji })

  type Content = string | (string | { helper: string; args?: unknown[]; props?: Record<string, unknown>; content?: Content } | { part: string; args?: unknown[]; props?: Record<string, unknown>; content?: Content })[]
  type Case = { name: string; helper?: string; args?: unknown[]; props?: Record<string, unknown>; content?: Content }
  type Builder = Record<string, (props: unknown, content?: unknown) => unknown> & { signatures?: Record<string, string[]> }

  const camelProps = (props: Record<string, unknown> = {}) =>
    Object.fromEntries(Object.entries(props).map(([name, value]) => [camel(name), value]))

  function given(names: readonly string[], args: unknown[] = [], props: Record<string, unknown> = {}, block: boolean) {
    const used = block ? names.filter((name) => name !== "content") : names
    const out = { ...props }
    let content: unknown
    args.forEach((value, index) =>
      used[index] === "content" ? (content = value) : value !== null && (out[used[index] as string] = value),
    )
    return { props: camelProps(out), content }
  }

  function nodes(content: Content, builder: Builder | undefined): unknown {
    if (typeof content === "string") return raw(content)
    return content.map((node) => {
      if (typeof node === "string") return raw(node)
      if ("helper" in node) {
        const call = given(signatures[node.helper] ?? [], node.args, node.props, node.content !== undefined)
        const children = node.content === undefined ? call.content : nodes(node.content, undefined)
        return (components[pascal(node.helper)] as (props: unknown) => unknown)({ ...call.props, children })
      }
      const part = builder?.[node.part]
      if (!part) throw new Error(`The builder has no ${node.part}`)
      const call = given(builder.signatures?.[node.part] ?? [], node.args, node.props, node.content !== undefined)
      return part(
        call.props,
        node.content === undefined ? call.content : (inner: Builder) => nodes(node.content as Content, inner),
      )
    })
  }

  for (const file of readdirSync(cases).filter((name) => name.endsWith(".yml") && name !== "normalize.yml").sort()) {
    const { component, cases: list } = Bun.YAML.parse(readFileSync(join(cases, file), "utf8")) as {
      component: string
      cases: Case[]
    }
    const spec = specs[component]
    describe(component, () => {
      for (const kase of list) {
        const helper = kase.helper ?? spec?.helpers[0]
        const render = helper && components[pascal(helper)]
        const run = () => {
          const block = kase.content !== undefined
          const call = given(signatures[helper as string] ?? [], kase.args, kase.props, block)
          const children = block
            ? typeof kase.content === "string"
              ? raw(kase.content)
              : (builder: Builder) => nodes(kase.content as Content, builder)
            : call.content === undefined
              ? undefined
              : typeof call.content === "string" && /^</.test(call.content)
                ? raw(call.content)
                : call.content
          const output = (render as (props: unknown) => { value: string })({ ...call.props, children })
          const expected = readFileSync(join(cases, "expected", `${component}.${kase.name}.html`), "utf8")
          expect(normalize(output.value)).toBe(expected)
        }
        if (render) test(kase.name, run)
        else test.skip(kase.name, run)
      }
    })
  }

  test("a core option as camelCase, an unknown prop named by the validator", () => {
    expect(components.LcButton?.({ iconPosition: "end", icon: "plus", children: "Add" }).value).toContain("Add")
    expect(() => components.LcButton?.({ loading: true })).toThrow(/busy/)
  })

  test("the errors speak TSX", () => {
    const message = (props: Record<string, unknown>, component = "LcButton") => {
      try {
        components[component]?.(props)
      } catch (error) {
        return (error as Error).message
      }
    }
    expect(message({ iconPostion: "end" })).toBe(`LcButton has no iconPostion prop; did you mean iconPosition="end"?`)
    expect(message({ loading: true })).toBe("LcButton: loading was removed in 0.24.0; use busy")
    expect(message({ variant: "huge" })).toContain("Invalid variant")
    expect(message({ foo: 1 })).toContain("foo is no attribute of <button>; pass it as data-* or aria-*")
  })

  test("the host is a prop of a component that reads one", () => {
    const table = components.LcTable
    expect(table?.({ label: "Cards", host: { path: "/cards" } }).value).toBeString()
  })

  test("a tsf Html child is not escaped, a string is", () => {
    const html = components.LcButton?.({ children: [raw("<b>x</b>"), "<i>"] }).value
    expect(html).toContain("<b>x</b>&lt;i&gt;")
  })

  test("the kit's text comes from frameworkText", () => {
    const asked: string[] = []
    connectFrameworkText((key, params) => (asked.push(key), `${key}:${JSON.stringify(params)}`))
    expect(t("lostcoords.ui.field.error_prefix")).toBe("ui.field.errorPrefix:{}")
    expect(t("lostcoords.ui.dialog.close", { title: "A" })).toBe('ui.dialog.close:{"title":"A"}')
    translator(undefined)
    expect(tsfKey("lostcoords.ui.combobox.results")).toBe("ui.combobox.results")
    expect(uiMessages.en?.field).toEqual({ optional: "(optional)", errorPrefix: "Error: " })
  })

  test("toastEvent, the dialog attributes and the out-of-band toast", () => {
    expect(toastEvent({ message: "Saved" })).toEqual({ message: "Saved", tone: "default" })
    expect(toastEvent({ message: "No", tone: "destructive", timeout: 0 })).toEqual({ message: "No", tone: "destructive", timeout: 0 })
    expect("target" in toastEvent({ message: "x" })).toBe(false)
    expect(() => toastEvent({ message: " " })).toThrow()
    expect(() => toastEvent({ message: "x", tone: "loud" as never })).toThrow(/tone/)
    expect(opensDialog("d")["data-lc-dialog-open"]).toBe("d")
    expect(closesDialog()).toEqual({ type: "button", "data-lc-dialog-close": "" })
    expect(toastOob(raw("<p>x</p>")).value).toBe('<div hx-swap-oob="beforeend:#lc-toasts"><p>x</p></div>')
  })
})
