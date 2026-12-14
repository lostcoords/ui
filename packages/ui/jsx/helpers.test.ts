// The shared interpreters read directly (attributes, normalize, translate, root): each line of them is a fact a case
// would hold only through a helper that happens to reach it, and `bin/mutation` found the ones no case did.
import { expect, test } from "bun:test"
import { classNames, flat, lcClass, merge, normalizeAttributes } from "./attributes.ts"
import { normalize } from "./normalize.ts"
import { element, modifierNames, pieceAttrs, rootAttrs, rootDefaults } from "./root.ts"
import { connectLocale, locale, t } from "./translate.ts"

test("classNames: strings, lists, hashes and blanks, each class once", () => {
  expect(classNames("a  b\tc", ["b", { d: true, e: false }], null, false, "  ", "")).toBe("a b c d")
  expect(classNames({ "x y": true })).toBe("x y")
  expect(classNames(null, "", " ", [])).toBeNull()
  expect(classNames("a\nb")).toBe("a b")
})

test("lcClass: a class per modifier, underscores as dashes, blanks skipped", () => {
  expect(lcClass("lc-x", "a_b", [["c"]], null, false, "", undefined)).toBe("lc-x lc-x--a-b lc-x--c")
  expect(lcClass("lc-x", 0)).toBe("lc-x lc-x--0")
  expect(lcClass("lc-x")).toBe("lc-x")
})

test("normalizeAttributes: data-* and aria-* join the hashes, other hashes are refused", () => {
  expect(
    normalizeAttributes({ "data-a-b": 1, data: { "c-d": 2 }, "aria-label": "x", id: "i" }),
  ).toEqual({ data: { c_d: 2, a_b: 1 }, aria: { label: "x" }, id: "i" })
  expect(normalizeAttributes({ id: "i" })).toEqual({ id: "i" })
  expect(normalizeAttributes({ params: { a: 1 }, class: { b: true } })).toEqual({
    params: { a: 1 },
    class: { b: true },
  })
  expect(() => normalizeAttributes({ title: { a: 1 } })).toThrow(
    "title: takes no hash; a part's attributes are title_attributes:",
  )
})

test("merge: data and aria hashes join key by key, only when both are hashes", () => {
  expect(merge({ data: { a: 1 }, aria: { x: 1 } }, { data: { b: 2 } })).toEqual({
    data: { a: 1, b: 2 },
    aria: { x: 1 },
  })
  expect(merge({ data: { a: 1 } }, { data: "s" })).toEqual({ data: "s" })
  expect(merge({ data: "s" }, { data: { a: 1 } })).toEqual({ data: { a: 1 } })
})

test("merge: token lists join once each, a blank side leaves the other alone", () => {
  const joined = merge(
    { data: { controller: "a  b" }, aria: { describedby: "x" } },
    { data: { controller: "b\nc" }, aria: { describedby: "y" } },
  )
  expect(joined.data).toEqual({ controller: "a b c" })
  expect(joined.aria).toEqual({ describedby: "x y" })
  expect(merge({ data: { controller: "a" } }, { data: { controller: " " } }).data).toEqual({
    controller: " ",
  })
  expect(merge({ data: { controller: "" } }, { data: { controller: "b" } }).data).toEqual({
    controller: "b",
  })
})

test("merge: classes and rel add up only when both are set; a null additive is skipped", () => {
  expect(merge({ class: "a", rel: "x" }, { class: "b c", rel: "y x" })).toEqual({
    class: "a b c",
    rel: "x y",
  })
  expect(merge({ class: "a" }, {})).toEqual({ class: "a" })
  expect(merge({}, { class: "b" })).toEqual({ class: "b" })
  expect(merge({ class: "a" }, { class: null })).toEqual({ class: "a" })
  expect(merge({ class: "a" }, { id: null })).toEqual({ class: "a", id: null })
})

test("merge: styles join with one semicolon, a blank one is not joined", () => {
  expect(merge({ style: "a: 1; " }, { style: "b: 2;" }).style).toBe("a: 1; b: 2")
  expect(merge({ style: "a: 1" }, { style: "b: 2" }).style).toBe("a: 1; b: 2")
  expect(merge({ style: "a: 1" }, {}).style).toBe("a: 1")
  expect(merge({}, { style: "b: 2" }).style).toBe("b: 2")
  expect(merge({ style: " " }, { style: "b: 2" }).style).toBe("b: 2")
})

test("merge: required joins only data token lists and wins elsewhere", () => {
  const out = merge(
    { data: { controller: "a" }, aria: { describedby: "x" } },
    { aria: { describedby: "y" } },
    { data: { controller: "b" }, aria: { describedby: "z" } },
  )
  expect(out.data).toEqual({ controller: "a b" })
  expect(out.aria).toEqual({ describedby: "z" })
})

test("flat: data and aria as data-* and aria-*, a boolean its own name, arrays and hashes as text", () => {
  expect(
    flat({
      data: { a_b: 1, skip: null },
      aria: { label: "x" },
      title: null,
      disabled: true,
      hidden: false,
      required: "false",
      open: "open",
      class: ["a", null, false, "", "b"],
      "data-x": 5,
      style: { a: 1 },
    }),
  ).toEqual({
    "data-a-b": "1",
    "aria-label": "x",
    disabled: "disabled",
    open: "open",
    class: "a b",
    "data-x": "5",
    style: '{"a":1}',
  })
  expect(flat({ data: "raw", aria: ["a", "b"] })).toEqual({ data: "raw", aria: "a b" })
})

test("normalize: comments, entities, tags and attributes the way the cases hold them", () => {
  expect(normalize("<!-- c --><p>a</p>")).toBe("<p>\n  a\n</p>\n")
  expect(normalize("<!-- <b> --><i>x</i>")).toBe("<i>\n  x\n</i>\n")
  expect(normalize("<p>&#x41;&#66;&amp;&lt;&gt;&quot;&apos;&nbsp;&bogus;&#x1F600;&AMP;</p>")).toBe(
    "<p>\n  AB&amp;&lt;&gt;\"'\u00a0&amp;bogus;\u{1F600}&amp;\n</p>\n",
  )
  expect(normalize('<p title="a&quot;b">x</p>')).toBe('<p title="a&quot;b">\n  x\n</p>\n')
  expect(normalize("<P B='1' a=2 C>x</P>")).toBe('<p a="2" b="1" c="">\n  x\n</p>\n')
  expect(normalize('<p z="1" a="2" m="3" b="4"></p>')).toBe('<p a="2" b="4" m="3" z="1">\n</p>\n')
  expect(normalize("<div><span>a</SPAN></div>b")).toBe(
    "<div>\n  <span>\n    a\n  </span>\n</div>\nb\n",
  )
  expect(normalize("<br><input value=x>t")).toBe('<br>\n<input value="x">\nt\n')
  expect(normalize("<path d=1 />x<b>y</b>")).toBe('<path d="1">\n</path>\nx\n<b>\n  y\n</b>\n')
  expect(normalize("<div>a</p>b</div>")).toBe("<div>\n  a\n  b\n</div>\n")
  expect(normalize("</p>x")).toBe("x\n")
  expect(normalize("a < b")).toBe("a\n&lt;\nb\n")
  expect(normalize("<p>  a \n\t b  </p>")).toBe("<p>\n  a b\n</p>\n")
  expect(normalize("<p>x&</p>")).toBe("<p>\n  x&amp;\n</p>\n")
  expect(normalize("<p>\0a\0</p>")).toBe("<p>\n  a\n</p>\n")
  expect(normalize("<p>   </p>")).toBe("<p>\n</p>\n")
  expect(normalize("<p>a\0</p><p>\0b</p>")).toBe("<p>\n  a\n</p>\n<p>\n  b\n</p>\n")
  expect(normalize("")).toBe("\n")
})

test("normalize: random ids are masked, counters too, but not longer ones", () => {
  expect(normalize('<p id="lc-field-abcDEF12">x</p>')).toBe('<p id="lc-field-RANDOM">\n  x\n</p>\n')
  expect(normalize('<p id="lc-field-abcDEF123">x</p>')).toBe(
    '<p id="lc-field-abcDEF123">\n  x\n</p>\n',
  )
  expect(normalize('<p id="lc-theme-12">x</p>')).toBe('<p id="lc-theme-RANDOM">\n  x\n</p>\n')
  expect(normalize('<p id="xlc-field-abcDEF12">x</p>')).toBe(
    '<p id="xlc-field-abcDEF12">\n  x\n</p>\n',
  )
})

test("t: locale fallback, overrides, plurals and values", () => {
  try {
    connectLocale(() => "ja-JP")
    expect(locale()).toBe("ja-JP")
    expect(t("lostcoords.ui.dialog.cancel")).toBe(t("dialog.cancel", {}))
    connectLocale(() => "xx_YY", { xx: { dialog: { cancel: "from xx" } } })
    expect(t("dialog.cancel")).toBe("from xx")
    connectLocale(() => "xx-YY", {
      "xx-YY": { dialog: { cancel: "exact" } },
      xx: { dialog: { cancel: "from xx" } },
    })
    expect(t("dialog.cancel")).toBe("exact")
    connectLocale(() => "zz", {})
    expect(t("dialog.close", { title: "T" })).toBe("Close T")
    expect(t("dialog.close", { other: 1 })).toBe("Close %{title}")
    expect(t("dialog.close", { title: 0 })).toBe("Close 0")
    expect(t("combobox.results", { count: 1 })).toBe("1 option")
    expect(t("combobox.results", { count: 2 })).toBe("2 options")
    expect(t("combobox.results", { count: 0 })).toBe("0 options")
    connectLocale(() => "zz", { zz: { combobox: { results: { other: "many %{count}" } } } })
    expect(t("combobox.results", { count: 1 })).toBe("many 1")
    expect(() => t("no.such.key")).toThrow("No translation for no.such.key")
    expect(() => t("dialog")).toThrow("No translation for dialog")
    expect(() => t("lostcoords.ui.no.such")).toThrow("No translation for lostcoords.ui.no.such")
  } finally {
    connectLocale(() => "en")
  }
})

test("root: modifiers, defaults, the element and the refusals", () => {
  expect(
    modifierNames("button", { variant: "primary", tone: "default", size: "", block: true }),
  ).toEqual(["primary", "block"])
  expect(modifierNames("button", { tone: "danger", layout: "inline", elevated: false })).toEqual([
    "danger",
  ])
  expect(modifierNames("separator", { orientation: "vertical" })).toEqual(["vertical"])
  expect(modifierNames("separator", { orientation: "horizontal" })).toEqual([])
  expect(modifierNames("card", { padding: "lg" })).toEqual(["padding-lg"])
  expect(modifierNames("card", { padding: "md" })).toEqual([])
  expect(modifierNames("icon_button", { size: "sm", iconSize: "lg" })).toEqual(["sm", "icon-lg"])
  expect(modifierNames("icon_button", { size: "sm", iconSize: "sm" })).toEqual(["sm"])
  expect(modifierNames("table", { padding: "sm", variant: "framed" }, "table")).toEqual([
    "padding-sm",
  ])
  expect(modifierNames("table", { padding: "sm", variant: "framed" }, "scroll")).toEqual(["framed"])
  expect(modifierNames("table", { padding: "sm", variant: "framed" })).toEqual([])
  expect(pieceAttrs("tag_input", "field", {}, { id: "x" })).toMatchObject({
    class: "lc-tag-input-field",
    type: "text",
    "data-slot": "tag-input-field",
    id: "x",
  })
  expect(pieceAttrs("meter", "bar", { barAttributes: { id: "b" } }, null)).toMatchObject({
    "data-slot": "meter-bar",
    id: "b",
  })
  expect(() => pieceAttrs("meter", "nope", {}, null)).toThrow("meter declares no nope")
  expect(() => modifierNames("nope", {})).toThrow("No component nope")
  expect(rootDefaults("button", {}, { class: "own", type: "button" })).toMatchObject({
    class: "lc-button own",
    type: "button",
    data: { slot: "button" },
  })
  expect(rootDefaults("button", {}, { data: { x: 1 } }).data).toEqual({ slot: "button", x: 1 })
  expect(rootDefaults("button", {}).class).toBe("lc-button")
  expect(() => rootDefaults("nope", {})).toThrow("No component nope")
  expect(rootAttrs("button", { variant: "primary" }, { class: "g", id: "i" })).toMatchObject({
    class: "lc-button lc-button--primary g",
    id: "i",
    "data-slot": "button",
  })
  expect(String(element("button", "LcButton", {}, {}, "x"))).toContain("<button")
  expect(() => element("button", "LcNope", {}, {})).toThrow("LcNope declares no element")
})
