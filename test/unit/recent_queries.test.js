// The recent queries behind lc_search's history:, run by node's own test runner. Storage is a
// stand-in that can hold anything or refuse.
import assert from "node:assert/strict"
import { describe, test } from "node:test"
import {
  cleanQuery,
  forgetQueries,
  recentQueries,
  rememberQuery,
} from "../../app/javascript/lostcoords/ui/helpers/recent_queries.js"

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
