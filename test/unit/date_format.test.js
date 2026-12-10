// formatDateValue() from helpers/date_format.js, run by node's own test runner: node --test test/unit/
import assert from "node:assert/strict"
import { describe, test } from "node:test"
import { formatDateValue } from "../../app/javascript/lostcoords/ui/helpers/date_format.js"

describe("formatDateValue", () => {
  test("a date reads in the locale's own style", () => {
    assert.equal(formatDateValue("date", "2026-12-10", "ja", "long"), "2026年12月10日")
    assert.equal(formatDateValue("date", "2026-12-10", "ja", "full"), "2026年12月10日木曜日")
    assert.equal(formatDateValue("date", "2026-12-10", "en", "long"), "December 10, 2026")
    assert.equal(formatDateValue("date", "2026-12-10", "es", "long"), "10 de diciembre de 2026")
  })

  test("a month, a time and a date and time keep to what the value holds", () => {
    assert.equal(formatDateValue("month", "2026-12", "ja", "long"), "2026年12月")
    assert.equal(formatDateValue("time", "09:30", "ja", "long"), "9:30")
    assert.equal(formatDateValue("datetime-local", "2026-12-10T09:30", "ja", "long"), "2026年12月10日 9:30")
  })

  test("the first and last days stay themselves in any zone", () => {
    assert.equal(formatDateValue("date", "2026-01-01", "en", "short"), "1/1/26")
    assert.equal(formatDateValue("date", "2026-12-31", "en", "short"), "12/31/26")
  })

  test("an empty or unfinished value is no text", () => {
    assert.equal(formatDateValue("date", "", "ja", "long"), "")
    assert.equal(formatDateValue("date", "2026-12", "ja", "long"), "")
    assert.equal(formatDateValue("week", "2026-W50", "ja", "long"), "")
  })

  test("a locale the browser doesn't know reads in its own", () => {
    assert.match(formatDateValue("date", "2026-12-10", "not a locale", "long"), /2026/)
  })
})
