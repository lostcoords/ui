import { describe, expect, test } from "bun:test"
import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { attributes, h, lcBadge, lcButton, locale, merge, raw, t, translator } from "./index.ts"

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
  test("an invalid value names the helper and what is allowed", () => {
    expect(() => lcBadge({ tone: "huge" })).toThrow(
      'Invalid tone: "huge" for lc_badge. Expected one of: "default", "primary"',
    )
  })

  test("an unknown option says what was meant", () => {
    expect(() => lcBadge({ variant: "primary" })).toThrow(
      'lc_badge has no variant: option; did you mean tone: "primary"?',
    )
    expect(() => lcButton({ iconPosition: "end" })).toThrow(`did you mean icon_position: "end"?`)
    expect(() => lcBadge({ colour: "x" })).toThrow("did you mean tone:")
  })

  test("a removed option says what replaces it", () => {
    expect(() => lcButton({ loading: true })).toThrow("loading: was removed in 0.24.0; use busy:")
  })

  test("data, aria and hyphenated names are attributes", () => {
    expect(lcBadge({ data: { probe: "1" }, "aria-label": "x" }, "New").toString()).toContain(
      'data-probe="1"',
    )
  })
})

describe("t", () => {
  test("reads the kit's text, interpolates, and picks one or other by count", () => {
    expect(t("lostcoords.ui.dialog.cancel")).toBe("Cancel")
    expect(t("lostcoords.ui.dialog.close", { title: "Plan" })).toBe("Close Plan")
    expect(t("lostcoords.ui.combobox.results", { count: 1 })).toBe("1 option")
    expect(t("lostcoords.ui.combobox.results", { count: 2 })).toBe("2 options")
  })

  test("a locale the kit ships, and a renderer's own translator", () => {
    expect(locale("ja")).toBe("ja")
    expect(t("lostcoords.ui.dialog.cancel")).not.toBe("Cancel")
    locale("en")
    translator((key) => `[${key}]`)
    expect(t("lostcoords.ui.dialog.cancel")).toBe("[lostcoords.ui.dialog.cancel]")
    translator()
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
