// The matching and ranking in helpers/listbox.js, run by node's own test runner. The keys and the
// announcement are DOM work; the browser specs for search and the emoji picker cover them.
import assert from "node:assert/strict"
import { register } from "node:module"
import { describe, test } from "node:test"

register("./kit_imports.mjs", import.meta.url)
const { entry, fieldKeydown, matches, normalize, rank } = await import(
  "../../packages/ui/js/helpers/listbox.js"
)

describe("normalize", () => {
  test("folds full-width Latin and half-width kana into the forms people type", () => {
    assert.equal(normalize("ＵＳＤ"), "usd")
    assert.equal(normalize("ｾﾝ"), "せん")
    assert.equal(normalize("  Ｃａｆé "), "café")
  })

  test("folds katakana into hiragana, so a query in either finds both", () => {
    assert.equal(normalize("カフェ"), normalize("かふぇ"))
    assert.equal(normalize("ｶﾌｪ"), "かふぇ")
    assert.equal(normalize("ラーメン"), "らーめん")
    assert.equal(matches("コーヒー専門店", "こーひー"), true)
  })

  test("lower-cases in the given language", () => {
    assert.equal(normalize("I", "tr"), "ı")
    assert.equal(normalize("I", "en"), "i")
  })

  test("a lang that is no language tag lower-cases without one", () => {
    assert.equal(normalize("USD", "en_US"), "usd")
  })
})

describe("matches", () => {
  test("every word of the query is somewhere in the text", () => {
    assert.ok(matches("Settings · Members", "mem set"))
    assert.ok(matches("センター", "ｾﾝ"))
    assert.ok(!matches("Settings", "mem"))
    assert.ok(matches("anything", ""))
  })
})

describe("rank", () => {
  const options = [
    { key: "USD", name: "USD", labels: ["US dollar", "$"], search: "USD US dollar united states" },
    { key: "AUD", name: "AUD", labels: ["Australian dollar"], search: "AUD Australian dollar" },
    { key: "SEK", name: "SEK", labels: ["スウェーデン・クローナ"], search: "SEK スウェーデン", popular: false },
    { key: "JPY", name: "JPY", labels: ["円"], search: "JPY 円 えん セン", popular: true },
  ].map(entry)

  test("a whole name first, then the start of a name, a label, a word, then anywhere", () => {
    assert.deepEqual(rank(options, "usd").map((option) => option.key), ["USD"])
    assert.deepEqual(rank(options, "dollar").map((option) => option.key), ["USD", "AUD"])
    assert.equal(rank(options, "ＵＳＤ")[0].key, "USD")
  })

  test("several words match in any order, as a rendered row's filter does", () => {
    assert.deepEqual(rank(options, "dollar us").map((option) => option.key), ["USD", "AUD"])
    assert.deepEqual(rank(options, "dollar yen").map((option) => option.key), [])
  })

  test("the popular rank first among equals", () => {
    assert.deepEqual(rank(options, "ｾﾝ").map((option) => option.key), ["JPY"])
    assert.deepEqual(rank(options, "").map((option) => option.key), [])
  })

  test("an entry keeps what it was given beside what it is matched by", () => {
    const [usd] = options
    assert.equal(usd.key, "USD")
    assert.deepEqual(usd.words, ["usd", "us", "dollar", "united", "states"])
  })
})

describe("fieldKeydown", () => {
  test("looks for an option only on ArrowDown and Enter, since finding one reads the layout", () => {
    let asked = 0
    const first = () => {
      asked += 1
    }
    fieldKeydown({ key: "a", target: { value: "a" } }, [], { first })
    assert.equal(asked, 0)
    fieldKeydown({ key: "ArrowDown", target: { value: "a" } }, [], { first })
    assert.equal(asked, 1)
  })
})
