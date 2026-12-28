// The recent queries behind lc_search's history:, run by node's own test runner. Storage is a
// stand-in that can hold anything or refuse.
import assert from "node:assert/strict"
import { describe, test } from "node:test"
import {
  cleanQuery,
  forgetQueries,
  forgetRecent,
  recentQueries,
  recentResults,
  rememberQuery,
  rememberResult,
} from "../../packages/ui/js/helpers/recent_queries.js"

function memory(initial = {}) {
  const items = new Map(Object.entries(initial))
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: (key) => items.delete(key),
    items,
  }
}

const refusing = {
  getItem() {
    throw new DOMException("Denied", "SecurityError")
  },
  setItem() {
    throw new DOMException("Full", "QuotaExceededError")
  },
  removeItem() {
    throw new DOMException("Denied", "SecurityError")
  },
}

test("history stays optional when the browser blocks access to localStorage itself", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage")
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new DOMException("Denied", "SecurityError")
    },
  })
  try {
    const entry = { url: "/maps", title: "Maps", detail: "" }
    assert.deepEqual(recentQueries("q"), [])
    assert.deepEqual(rememberQuery("q", "park", 3), ["park"])
    assert.deepEqual(recentResults("r"), [])
    assert.deepEqual(rememberResult("r", entry, 3), [entry])
    forgetQueries("q")
    forgetRecent("q", "park", false)
    const store = memory()
    rememberQuery("q", "park", 3, store)
    assert.deepEqual(recentQueries("q", store), ["park"])
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original)
    else Reflect.deleteProperty(globalThis, "localStorage")
  }
})

test("a refused removal leaves the stored history intact", () => {
  const store = memory({ q: '["one","two"]' })
  forgetRecent("q", "one", false, { ...store, setItem: refusing.setItem })
  assert.deepEqual(recentQueries("q", store), ["one", "two"])
})

describe("rememberQuery", () => {
  test("puts the newest first, once, and keeps the limit", () => {
    const storage = memory()
    rememberQuery("k", "tokyo", 3, storage)
    rememberQuery("k", "osaka", 3, storage)
    rememberQuery("k", "kyoto", 3, storage)
    rememberQuery("k", "tokyo", 3, storage)
    assert.deepEqual(rememberQuery("k", "nara", 3, storage), ["nara", "tokyo", "kyoto"])
    assert.deepEqual(recentQueries("k", storage), ["nara", "tokyo", "kyoto"])
  })

  test("folds only whitespace, and skips an empty query", () => {
    const storage = memory()
    rememberQuery("k", "  New   York ", 5, storage)
    rememberQuery("k", "   ", 5, storage)
    rememberQuery("k", "new york", 5, storage)
    assert.deepEqual(recentQueries("k", storage), ["new york", "New York"])
    assert.equal(cleanQuery(" 渋谷　駅 "), "渋谷 駅")
  })

  test("keeps each key's list apart", () => {
    const storage = memory()
    rememberQuery("a", "one", 5, storage)
    rememberQuery("b", "two", 5, storage)
    assert.deepEqual(recentQueries("a", storage), ["one"])
  })
})

describe("recentQueries", () => {
  test("is empty for something else under the key", () => {
    assert.deepEqual(recentQueries("k", memory({ k: "not json" })), [])
    assert.deepEqual(recentQueries("k", memory({ k: '{"q":1}' })), [])
    assert.deepEqual(recentQueries("k", memory({ k: '["ok", 3, null, " "]' })), ["ok"])
  })

  test("storage that refuses keeps no history and throws nothing", () => {
    assert.deepEqual(rememberQuery("k", "tokyo", 5, refusing), ["tokyo"])
    assert.deepEqual(recentQueries("k", refusing), [])
    assert.doesNotThrow(() => forgetQueries("k", refusing))
  })
})

describe("forgetQueries", () => {
  test("forgets the key's list only", () => {
    const storage = memory({ k: '["a"]', other: '["b"]' })
    forgetQueries("k", storage)
    assert.deepEqual(recentQueries("k", storage), [])
    assert.deepEqual(recentQueries("other", storage), ["b"])
  })
})

describe("rememberResult", () => {
  const result = (url, title, detail = "") => ({ url, title, detail })

  test("puts the newest first, once by its URL, and keeps the limit", () => {
    const storage = memory()
    rememberResult("k", result("/places/1", "Sagyo Cafe", "Shibuya"), 2, storage)
    rememberResult("k", result("/places/2", "Komorebi"), 2, storage)
    rememberResult("k", result("/places/1", "Sagyo Cafe ", " Shibuya  station"), 2, storage)
    rememberResult("k", result("/places/3", "Night Owl"), 2, storage)
    assert.deepEqual(recentResults("k", storage), [
      result("/places/3", "Night Owl"),
      result("/places/1", "Sagyo Cafe", "Shibuya station"),
    ])
  })

  test("keeps no result without a title, or with a link to another site", () => {
    const storage = memory()
    rememberResult("k", result("/places/1", "  "), 5, storage)
    rememberResult("k", result("https://example.com/", "Elsewhere"), 5, storage)
    rememberResult("k", result("javascript:alert(1)", "Script"), 5, storage)
    assert.deepEqual(recentResults("k", storage), [])
  })

  test("reads back only well-formed entries on this site", () => {
    const storage = memory({
      k: JSON.stringify([
        result("/a", "A", "first"),
        { url: "/b", title: "B", detail: 3 },
        { url: "/c" },
        "a query",
        result("//example.com/x", "Elsewhere"),
      ]),
    })
    assert.deepEqual(recentResults("k", storage), [result("/a", "A", "first"), result("/b", "B")])
    assert.deepEqual(recentResults("k", memory({ k: "{oops" })), [])
  })

  test("a storage that refuses keeps nothing and throws nothing", () => {
    assert.deepEqual(rememberResult("k", result("/a", "A"), 5, refusing), [result("/a", "A")])
    assert.deepEqual(recentResults("k", refusing), [])
  })
})
