// The Html marker, and the server side of the kit's htmx events: what lets a kit component sit in another JSX runtime's
// tree and the other way round. The one runtime that is not this one is tsf's; with a checkout beside this one
// (../tsf) its own Html is held to the marker too.
import { afterAll, describe, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { existsSync } from "node:fs"
import { join } from "node:path"
import {
  closesDialog,
  connectHost,
  connectLocale,
  Html,
  h,
  hostOf,
  isSafeHtml,
  LcBadge,
  opensDialog,
  raw,
  resetHost,
  SAFE,
  toastEvent,
  toastOob,
} from "./index.ts"
import { t } from "./translate.ts"

/**
 * Another runtime's Html, written as its author does with the kit unseen: no import from it. The registered
 * symbol on the prototype and `value` are all it implements.
 */
class OtherHtml {
  constructor(readonly value: string) {}
  toString() {
    return this.value
  }
}
Object.defineProperty(OtherHtml.prototype, Symbol.for("lostcoords.html"), {
  get(this: OtherHtml) {
    return this.value
  },
})

describe("the Html marker", () => {
  test("is the registered symbol lostcoords.html, holding the text", () => {
    expect(SAFE).toBe(Symbol.for("lostcoords.html"))
    expect((raw("<b>x</b>") as unknown as Record<symbol, string>)[SAFE]).toBe("<b>x</b>")
  })

  test("a child of another runtime that carries it is written unescaped, and is an Html", () => {
    const other = new OtherHtml("<i>y</i>")
    expect(other instanceof Html).toBe(true)
    expect(isSafeHtml(other)).toBe(true)
    expect(h("p", null, other, "<").toString()).toBe("<p><i>y</i>&lt;</p>")
    expect(LcBadge({ children: other }).toString()).toContain("<i>y</i>")
  })

  test("the two Html types are assignable to each other at compile time, with no cast", () => {
    const toKit: Html = new OtherHtml("<i>y</i>")
    const toOther: OtherHtml = raw("<i>y</i>")
    expect(toKit.toString()).toBe(toOther.toString())
  })

  test("what came from JSON, or is a plain object without the symbol, is never safe", () => {
    const parsed = JSON.parse('{"value":"<script>x</script>"}')
    expect(parsed instanceof Html).toBe(false)
    expect(h("p", null, parsed as never).toString()).not.toContain("<script>")
    expect({ value: "<b>" } instanceof Html).toBe(false)
    expect(h("p", null, JSON.parse('{"lostcoords.html":"<b>"}') as never).toString()).not.toContain(
      "<b>",
    )
  })

  test("a string that only looks like HTML is escaped", () => {
    expect(h("p", null, "<i>").toString()).toBe("<p>&lt;i&gt;</p>")
  })
})

describe("the htmx events", () => {
  test("toastEvent, the dialog attributes and the out-of-band toast", () => {
    expect(toastEvent({ message: "Saved" })).toEqual({ message: "Saved", tone: "default" })
    expect(toastEvent({ message: "No", tone: "destructive", timeout: 0 })).toEqual({
      message: "No",
      tone: "destructive",
      timeout: 0,
    })
    expect("target" in toastEvent({ message: "x" })).toBe(false)
    expect(() => toastEvent({ message: " " })).toThrow()
    expect(() => toastEvent({ message: "x", tone: "loud" as never })).toThrow(/tone/)
    expect(opensDialog("d")["data-lc-dialog-open"]).toBe("d")
    expect(closesDialog()).toEqual({ type: "button", "data-lc-dialog-close": "" })
    expect(toastOob(raw("<p>x</p>")).value).toBe(
      '<div hx-swap-oob="beforeend:#lc-toasts"><p>x</p></div>',
    )
  })
})

const tsf = join(import.meta.dir, "../../../../tsf/src/jsx/runtime.ts")
describe("tsf's runtime", () => {
  test.skipIf(!existsSync(tsf))(
    "writes a kit component as it is, and a kit component takes tsf's Html",
    async () => {
      const { jsx, raw: tsfRaw } = (await import(tsf)) as typeof import("tsf/jsx-runtime")
      const page = jsx("main", {
        children: [LcBadge({ children: tsfRaw("<b>x</b>") as never }), "<i>"],
      })
      expect(page.value).toContain('<span class="lc-badge')
      expect(page.value).toContain("<b>x</b>")
      expect(page.value).toContain("&lt;i&gt;")
    },
  )
})

describe("what a render reads at render time", () => {
  afterAll(() => {
    connectLocale(() => "en")
    resetHost()
  })

  test("two renders awaiting in turn each see their own locale and host", async () => {
    const request = new AsyncLocalStorage<{ locale: string; path: string }>()
    connectLocale(() => request.getStore()?.locale ?? "en")
    connectHost(() => ({ path: request.getStore()?.path ?? "/" }))
    const render = (locale: string, path: string, wait: number) =>
      request.run({ locale, path }, async () => {
        await new Promise((resolve) => setTimeout(resolve, wait))
        const dialog = LcBadge({ children: t("lostcoords.ui.dialog.cancel") }).toString()
        await new Promise((resolve) => setTimeout(resolve, wait))
        return [dialog, hostOf().path] as const
      })
    const [ja, en] = await Promise.all([render("ja", "/ja", 10), render("en", "/en", 2)])
    expect(ja[0]).not.toContain("Cancel")
    expect(en[0]).toContain("Cancel")
    expect(ja[1]).toBe("/ja")
    expect(en[1]).toBe("/en")
  })
})

describe("the automatic runtime", () => {
  test("the development transform accepts empty, single and multiple children", async () => {
    const { jsx, jsxDEV, jsxs } = await import("./jsx-runtime.ts")
    expect(jsxDEV("img", { alt: "" })).toEqual(jsx("img", { alt: "" }))
    const label = jsx("b", { children: "A&B" })
    for (const children of [label, 0, "a < b", null, [], [label], ["a", label]]) {
      expect(jsxDEV("p", { children })).toEqual(jsx("p", { children }))
    }
    expect(jsxDEV("p", { children: [label, "b"] })).toEqual(jsxs("p", { children: [label, "b"] }))
    const items = [label]
    const List = ({ children }: { children: unknown }) => {
      expect(children).toBe(items)
      return label
    }
    jsxDEV(List, { children: items })
  })

  test("writes what h writes", async () => {
    const { jsx, jsxs, Fragment } = await import("./jsx-runtime.ts")
    expect(jsx("p", { class: "x", children: "a<" }).toString()).toBe('<p class="x">a&lt;</p>')
    expect(jsxs("p", { children: ["a", jsx("b", { children: "c" })] }).toString()).toBe(
      "<p>a<b>c</b></p>",
    )
    expect(jsx(Fragment, { children: "x" }).toString()).toBe("x")
  })
})
