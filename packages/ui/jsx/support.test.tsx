/** @jsx h */
/** @jsxFrag Fragment */
/** @jsxRuntime classic */
// The helpers the components share (Rails' button_to, form tags, parameterize, the part machinery), read directly:
// what `bin/mutation` found no case holds.
import { describe, expect, test } from "bun:test"
import { LcCodeBlock } from "./components/code_block.tsx"
import { LcDialog } from "./components/dialog.tsx"
import { sheetDialog } from "./components/sheet.tsx"
import { h, raw, render } from "./jsx.ts"
import {
  captureContent,
  checkBoxTag,
  collect,
  fileFieldTag,
  formButton,
  formWith,
  hiddenFieldTag,
  lcLabel,
  lcSize,
  lcTransitionName,
  linkTo,
  parameterize,
  part,
  present,
  sanitizeToId,
  scoped,
  toJson,
} from "./support.tsx"

const out = (html: unknown) => render(html as never)

test("sheetDialog defaults to fitting its content when called without detents", () => {
  expect(out(sheetDialog({}, { aria: { label: "Details" } }, "Content"))).toContain(
    'data-lc-sheet-detents="fit"',
  )
})

test("a code block joins JSX source children and skips empty conditional children", () => {
  const source = LcCodeBlock.Source({ children: ["const ", null, false, "value = 1"] })
  expect(out(LcCodeBlock({ id: "example", children: source }))).toContain(
    "<code>const value = 1</code>",
  )
})

test("a dialog passes its opener attributes to a custom JSX trigger", () => {
  const trigger = LcDialog.Trigger({
    children: (wired) => (
      <button type="button" {...wired}>
        Open
      </button>
    ),
  })
  const html = out(LcDialog({ id: "details", title: "Details", children: trigger }))
  expect(html).toContain('<button type="button" aria-haspopup="dialog" aria-controls="details"')
  expect(html).toContain('data-lc-dialog-open="details">Open</button>')
})

describe("formButton", () => {
  test("post is the default and writes only the button", () => {
    expect(out(formButton("Go", "/x"))).toBe(
      '<form class="button_to" action="/x" method="post"><button type="submit">Go</button></form>',
    )
  })
  test("get keeps its verb, other verbs go in _method, params nest, a token follows the button", () => {
    expect(out(formButton("Go", "/x", { method: "GET" }))).toContain('method="get"')
    const html = out(
      formButton("Go", "/x", {
        method: "DELETE",
        authenticityToken: "tok",
        formClass: "f",
        form: { id: "i" },
        params: { a: 1, b: [2, 3], c: { d: { e: 4 } }, n: null },
        id: "b",
      }),
    )
    expect(html).toContain('class="f"')
    expect(html).toContain('id="i"')
    expect(html).toContain('method="post"')
    expect(html).toContain('<input type="hidden" name="_method" value="delete">')
    expect(html).toContain('<button type="submit" id="b">Go</button>')
    expect(html).toContain('name="authenticity_token" value="tok" autocomplete="off"')
    expect(html).toContain('name="a" value="1"')
    expect(html).toContain('name="b[]" value="2"')
    expect(html).toContain('name="b[]" value="3"')
    expect(html).toContain('name="c[d][e]" value="4"')
    expect(html).toContain('name="n" value="null"')
    expect(html.indexOf("<button")).toBeLessThan(html.indexOf("authenticity_token"))
    expect(out(formButton("Go", "/x", { method: "post", authenticityToken: 5 }))).not.toContain(
      "authenticity_token",
    )
    expect(out(formButton("Go", "/x", { method: "post" }))).not.toContain("_method")
  })
})

describe("size, label and presence", () => {
  test("lcSize", () => {
    expect(lcSize("--w", "md")).toEqual(["md", null])
    expect(lcSize("--w", null)).toEqual([null, null])
    expect(lcSize("--w", 0.5)).toEqual([null, "--w: calc(var(--spacing) * 0.5)"])
    expect(() => lcSize("--w", 0)).toThrow("Invalid size: 0. A spacing step is positive")
    expect(() => lcSize("--w", -1)).toThrow("Invalid size: -1")
    expect(() => lcSize("--w", Number.NaN)).toThrow("Invalid size: NaN")
  })
  test("lcTransitionName", () => {
    expect(lcTransitionName(null)).toBeNull()
    expect(lcTransitionName("site-nav")).toEqual({ style: "--_lc-transition-name: site-nav" })
    expect(() => lcTransitionName("none")).toThrow("Invalid transitionName")
    expect(() => lcTransitionName("a b")).toThrow("Invalid transitionName")
    expect(() => lcTransitionName("1a")).toThrow("Invalid transitionName")
  })
  test("lcLabel refuses blank values", () => {
    for (const blank of [null, undefined, false, "", "  "])
      expect(() => lcLabel(blank, "label")).toThrow("label must not be blank")
    expect(() => lcLabel("x", "label")).not.toThrow()
    expect(() => lcLabel(0, "label")).not.toThrow()
    expect(() => lcLabel(true, "label")).not.toThrow()
  })
  test("present", () => {
    expect(present(null)).toBe(false)
    expect(present(false)).toBe(false)
    expect(present(" \n")).toBe(false)
    expect(present("a")).toBe(true)
    expect(present(0)).toBe(true)
    expect(present(true)).toBe(true)
    expect(present(raw("  "))).toBe(false)
    expect(present(raw("<b></b>"))).toBe(true)
  })
})

describe("Rails' tags", () => {
  test("linkTo, input tags, form_with", () => {
    expect(out(linkTo("x", "/u", { class: "c" }))).toBe('<a href="/u" class="c">x</a>')
    expect(sanitizeToId("user[avatar]")).toBe("user_avatar")
    expect(sanitizeToId("a b:c.d-e")).toBe("a_b:c.d-e")
    expect(out(fileFieldTag("user[avatar]"))).toBe(
      '<input type="file" name="user[avatar]" id="user_avatar">',
    )
    expect(out(hiddenFieldTag("a", 5))).toBe('<input type="hidden" name="a" id="a" value="5">')
    expect(out(hiddenFieldTag("a", null))).toBe('<input type="hidden" name="a" id="a">')
    expect(out(checkBoxTag("a"))).toBe('<input type="checkbox" name="a" id="a" value="1">')
    expect(out(checkBoxTag("a", "2", true))).toBe(
      '<input type="checkbox" name="a" id="a" value="2" checked="checked">',
    )
    expect(out(formWith({ url: "/u" }, "x"))).toBe(
      '<form accept-charset="UTF-8" action="/u" method="post">x</form>',
    )
    const html = out(
      formWith({ url: "/u", method: "patch", multipart: true, authenticityToken: "t" }),
    )
    expect(html).toContain('enctype="multipart/form-data"')
    expect(html).toContain('<input type="hidden" name="_method" value="patch">')
    expect(html).toContain('<input type="hidden" name="authenticity_token" value="t">')
    expect(out(formWith({ url: "/u", method: "GET" }))).toContain('method="get"')
    expect(out(formWith({ url: "/u", method: "post" }))).not.toContain("_method")
  })
  test("parameterize and toJson", () => {
    expect(parameterize("Héllo,  Wörld__x -- y!")).toBe("hello-world__x-y")
    expect(parameterize("--a--")).toBe("a")
    expect(parameterize("a1-B_c")).toBe("a1-b_c")
    expect(toJson({ a: "<b>&  " })).toBe('{"a":"\\u003cb\\u003e\\u0026\\u2028\\u2029"}')
  })
})

describe("parts", () => {
  type P = Record<string, (props: never) => ReturnType<typeof raw>>
  const Item = part<{ children?: unknown; n?: number }>("LcList", "Item")
  const Other = part<object>("LcOther", "Item")
  const builder: P = {
    Item: ((props: { children?: unknown; n?: number }) =>
      raw(`<li data-n="${props.n ?? ""}">${out(props.children as never)}</li>`)) as never,
  }

  test("collect hands each part to the builder in order and keeps the rest", () => {
    const { content, parts, all } = collect(
      ["a", <Item n={1} />, [<Item n={2}>inner</Item>, "b"]] as never,
      "LcList",
      builder,
    )
    expect(content).toEqual(["a", "b"])
    expect(parts.map(out)).toEqual(['<li data-n="1"></li>', '<li data-n="2">inner</li>'])
    expect(all.map((child) => out(child as never))).toEqual([
      "a",
      '<li data-n="1"></li>',
      '<li data-n="2">inner</li>',
      "b",
    ])
  })
  test("a part of another owner is content, a part the builder lacks is refused", () => {
    const foreign = <Other />
    expect(collect(foreign as never, "LcList", builder).content).toEqual([foreign])
    const Missing = part<object>("LcList", "Nope")
    expect(() => collect((<Missing />) as never, "LcList", builder)).toThrow(
      "LcList has no Nope part",
    )
  })
  test("nested parts collect through their own children", () => {
    const nested = {
      Item: ((props: { children?: unknown }) =>
        raw(`<li>${out(props.children as never)}</li>`)) as never,
    }
    const html = out(
      collect(
        (
          <Item>
            <Item>deep</Item>
          </Item>
        ) as never,
        "LcList",
        nested,
      ).all as never,
    )
    expect(html).toBe("<li><li>deep</li></li>")
  })
  test("scoped replaces tokens written inside elements, in order, and leaves foreign ones", () => {
    const List = scoped((props: { children?: unknown }) => {
      const { all } = collect(props.children as never, "LcList", builder)
      return <ul>{all}</ul>
    })
    expect(
      out(
        <List>
          <Item n={1} />x
        </List>,
      ),
    ).toBe('<ul><li data-n="1"></li>x</ul>')
    const Table = scoped((props: { children?: unknown }) => (
      <table>{props.children as never}</table>
    ))
    const scopedBuilder = scoped(() => {
      collect(undefined, "LcList", builder)
      return (
        <div>
          <p>
            <Item n={3}>t</Item>
          </p>
        </div>
      )
    })
    expect(out(scopedBuilder({}))).toBe('<div><p><li data-n="3">t</li></p></div>')
    expect(out(Table({ children: <Other /> }))).toContain("<!--lc-part:")
    const Bad = part<object>("LcList", "Nope")
    const broken = scoped(() => {
      collect(undefined, "LcList", builder)
      return (
        <div>
          <Bad />
        </div>
      )
    })
    expect(() => broken({})).toThrow("LcList has no Nope part")
  })
  test("an uncollected part fails when rendered", () => {
    expect(() =>
      String(
        <div>
          <Item />
        </div>,
      ),
    ).toThrow("LcList.Item goes inside LcList")
  })
  test("captureContent calls a function with the builder", () => {
    expect(captureContent((b: string) => `got ${b}`, "B")).toBe("got B")
    expect(captureContent("text", "B")).toBe("text")
  })
})
