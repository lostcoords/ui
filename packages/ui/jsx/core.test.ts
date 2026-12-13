import { describe, expect, test } from "bun:test"
import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { ja } from "../locales/index.ts"
import { attributes, connectLocale, h, LcBadge, merge, raw } from "./index.ts"
import { t } from "./translate.ts"

describe("the runtime", () => {
  test("text is escaped, Html is not, and an attribute that is false or nil is left out", () => {
    expect(
      h("p", { class: "a&b", hidden: false, title: null }, "<b>", raw("<i>x</i>")).toString(),
    ).toBe('<p class="a&amp;b">&lt;b&gt;<i>x</i></p>')
  })

  test("a void element writes no closing tag and takes no children", () => {
    expect(h("input", { type: "text" }).toString()).toBe('<input type="text">')
    expect(() => h("input", {}, "x")).toThrow("void element")
  })

  test("a component is called with its props and its children", () => {
    expect(h(LcBadge, { tone: "primary" }, "New").toString()).toContain("New")
  })
})

describe("attributes", () => {
  test("the caller's win, classes and token lists add up, data-* moves into data", () => {
    const merged = merge(
      { class: "lc-a", data: { controller: "x" } },
      { class: "b", "data-controller": "y", "data-slot": "s" },
    )
    expect(
      attributes(
        { class: "lc-a", data: { controller: "x" } },
        { class: "b", "data-controller": "y", "data-slot": "s" },
      ),
    ).toEqual({ class: "lc-a b", "data-controller": "x y", "data-slot": "s" })
    expect(merged.class).toBe("lc-a b")
  })

  test("a boolean attribute writes its own name, a nil none", () => {
    expect(attributes({ disabled: true, hidden: false, title: null })).toEqual({
      disabled: "disabled",
    })
  })
})

describe("the validator", () => {
  test("data, aria and hyphenated names are attributes", () => {
    expect(
      LcBadge({ data: { probe: "1" }, "aria-label": "x", children: "New" }).toString(),
    ).toContain('data-probe="1"')
  })
})

describe("t", () => {
  test("reads the kit's text, interpolates, and picks one or other by count", () => {
    connectLocale(() => "en")
    expect(t("lostcoords.ui.dialog.cancel")).toBe("Cancel")
    expect(t("lostcoords.ui.dialog.close", { title: "Plan" })).toBe("Close Plan")
    expect(t("lostcoords.ui.combobox.results", { count: 1 })).toBe("1 option")
    expect(t("lostcoords.ui.combobox.results", { count: 2 })).toBe("2 options")
  })

  test("the locale is the host's, per call, and an override spreads a pack", () => {
    let locale = "ja"
    connectLocale(() => locale, {
      ja: { ...ja, dialog: { ...(ja.dialog as object), cancel: "やめる" } },
    })
    expect(t("lostcoords.ui.dialog.cancel")).toBe("やめる")
    expect(t("lostcoords.ui.dialog.close", { title: "A" })).toBe(
      (ja.dialog as Record<string, string>).close?.replace("%{title}", "A") as string,
    )
    locale = "en"
    expect(t("lostcoords.ui.dialog.cancel")).toBe("Cancel")
    connectLocale(() => "en")
  })

  test("a regional locale falls back to its language, then to English", () => {
    connectLocale(() => "ja-JP")
    expect(t("lostcoords.ui.dialog.cancel")).toBe(
      (ja.dialog as Record<string, string>).cancel as string,
    )
    connectLocale(() => "ja_JP")
    expect(t("lostcoords.ui.dialog.cancel")).toBe(
      (ja.dialog as Record<string, string>).cancel as string,
    )
    connectLocale(() => "xx-YY")
    expect(t("lostcoords.ui.dialog.cancel")).toBe("Cancel")
    connectLocale(() => "ja-JP", { ja: { dialog: { cancel: "やめる" } } })
    expect(t("lostcoords.ui.dialog.cancel")).toBe("やめる")
    connectLocale(() => "en")
  })
})

test("every component that has cases has its module", () => {
  const cases = readdirSync(join(import.meta.dir, "../../../spec/cases"))
    .filter((name) => name.endsWith(".yml") && name !== "normalize.yml")
    .map((name) => name.replace(".yml", ""))
  expect(
    cases.filter((name) => !existsSync(join(import.meta.dir, "components", `${name}.tsx`))),
  ).toEqual([])
})
