// guardRootLanguage() from helpers/root_language.js, run by node's own test runner: node --test test/unit/
//
// The stand-in root keeps its attributes in a map and counts every write that reaches it, which
// is what the browser would restyle the page for.
import assert from "node:assert/strict"
import { beforeEach, describe, test } from "node:test"
import { guardRootLanguage } from "../../app/javascript/lostcoords/ui/helpers/root_language.js"

class FakeRoot {
  attributes = new Map([["lang", "en"]])
  writes = []

  getAttribute(name) {
    return this.attributes.get(name.toLowerCase()) ?? null
  }

  setAttribute(name, value) {
    this.writes.push([name, String(value)])
    this.attributes.set(name.toLowerCase(), String(value))
  }
}

describe("guardRootLanguage", () => {
  let root
  beforeEach(() => {
    root = new FakeRoot()
    guardRootLanguage(root)
  })

  test("a lang or dir write of the value the root has never reaches it", () => {
    root.setAttribute("dir", "rtl")
    root.writes.length = 0
    root.setAttribute("lang", "en")
    root.setAttribute("LANG", "en")
    root.setAttribute("dir", "rtl")
    assert.deepEqual(root.writes, [])
  })

  test("a change of language or direction is written", () => {
    root.setAttribute("lang", "ja")
    root.setAttribute("dir", "rtl")
    assert.deepEqual(root.writes, [
      ["lang", "ja"],
      ["dir", "rtl"],
    ])
    assert.equal(root.getAttribute("lang"), "ja")
  })

  test("any other attribute is written as it comes, the same value or not", () => {
    root.setAttribute("aria-busy", "true")
    root.setAttribute("aria-busy", "true")
    assert.equal(root.writes.length, 2)
  })

  test("guarding twice wraps setAttribute once", () => {
    const guarded = root.setAttribute
    guardRootLanguage(root)
    assert.equal(root.setAttribute, guarded)
    root.setAttribute("lang", "ja")
    assert.equal(root.writes.length, 1)
  })

  test("only the root it is given is guarded", () => {
    const other = new FakeRoot()
    other.setAttribute("lang", "en")
    assert.equal(other.writes.length, 1)
  })
})
