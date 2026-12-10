// The data-lc-hotkey syntax from helpers/hotkey_syntax.js, run by node's own test runner:
// node --test test/unit/
import assert from "node:assert/strict"
import { describe, test } from "node:test"
import {
  ariaKeyshortcuts,
  comboFromEvent,
  comboLabels,
  matchSequence,
  parseHotkey,
} from "../../app/javascript/lostcoords/ui/helpers/hotkey_syntax.js"

const mac = { apple: true }
const pc = { apple: false }
const press = (key, modifiers = {}, code = "") => ({
  key,
  code,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  shiftKey: false,
  ...modifiers,
})

describe("parseHotkey", () => {
  test("a key, a sequence and alternatives", () => {
    assert.deepEqual(parseHotkey("1", pc), [["1"]])
    assert.deepEqual(parseHotkey("g d", pc), [["g", "d"]])
    assert.deepEqual(parseHotkey("g d, g h", pc), [
      ["g", "d"],
      ["g", "h"],
    ])
  })

  test("Mod is Meta on Apple platforms and Control elsewhere", () => {
    assert.deepEqual(parseHotkey("Mod+k", mac), [["Meta+k"]])
    assert.deepEqual(parseHotkey("Mod+k", pc), [["Control+k"]])
    assert.deepEqual(parseHotkey("mod+shift+K", pc), [["Control+Shift+K"]])
  })

  test("modifiers take one order, whatever order they are written in", () => {
    assert.deepEqual(parseHotkey("Shift+Alt+Control+x", pc), [["Control+Alt+Shift+X"]])
    assert.deepEqual(parseHotkey("Ctrl+Enter", pc), [["Control+Enter"]])
  })

  test("Shift goes before a character Shift types, and stays before a letter or a named key", () => {
    assert.deepEqual(parseHotkey("?", pc), [["?"]])
    assert.deepEqual(parseHotkey("Shift+?", pc), [["?"]])
    assert.deepEqual(parseHotkey("Shift+a", pc), [["Shift+A"]])
    assert.deepEqual(parseHotkey("A", pc), [["a"]])
    assert.deepEqual(parseHotkey("Shift+Enter", pc), [["Shift+Enter"]])
  })

  test("Plus, Space and the comma key", () => {
    assert.deepEqual(parseHotkey("Plus", pc), [["+"]])
    assert.deepEqual(parseHotkey("Control++", pc), [["Control++"]])
    assert.deepEqual(parseHotkey("Space", pc), [["Space"]])
    assert.deepEqual(parseHotkey("a,,", pc), [["a"], [","]])
    assert.deepEqual(parseHotkey("Control+,,x", pc), [["Control+,"], ["x"]])
  })

  test("an unknown modifier or an empty hotkey names nothing", () => {
    assert.deepEqual(parseHotkey("Hyper+k", pc), [])
    assert.deepEqual(parseHotkey("", pc), [])
    assert.deepEqual(parseHotkey(undefined, pc), [])
  })
})

describe("comboFromEvent", () => {
  test("spells a key press as a declared hotkey is spelled", () => {
    assert.equal(comboFromEvent(press("g"), pc), "g")
    assert.equal(comboFromEvent(press("K", { metaKey: true, shiftKey: true }), mac), "Meta+Shift+K")
    assert.equal(comboFromEvent(press("k", { metaKey: true, shiftKey: true }), mac), "Meta+Shift+K")
    assert.equal(comboFromEvent(press("?", { shiftKey: true }), pc), "?")
    assert.equal(comboFromEvent(press(" "), pc), "Space")
    assert.equal(comboFromEvent(press("Enter", { ctrlKey: true }), pc), "Control+Enter")
  })

  test("Caps Lock leaves a letter's hotkey as it is", () => {
    assert.equal(comboFromEvent(press("G"), pc), "g")
  })

  test("Option on a Mac reads the physical key", () => {
    assert.equal(comboFromEvent(press("å", { altKey: true }, "KeyA"), mac), "Alt+a")
    assert.equal(comboFromEvent(press("¡", { altKey: true }, "Digit1"), mac), "Alt+1")
  })

  test("a modifier alone is no combo", () => {
    for (const key of ["Shift", "Control", "Alt", "Meta"])
      assert.equal(comboFromEvent(press(key), pc), null)
  })
})

describe("matchSequence", () => {
  const sequences = parseHotkey("g d, g h", pc)

  test("exact, the start of a sequence, or neither", () => {
    assert.equal(matchSequence(sequences, ["g"]), "prefix")
    assert.equal(matchSequence(sequences, ["g", "d"]), "exact")
    assert.equal(matchSequence(sequences, ["g", "x"]), null)
    assert.equal(matchSequence(sequences, ["d"]), null)
    assert.equal(matchSequence(parseHotkey("1", pc), ["1"]), "exact")
  })
})

describe("ariaKeyshortcuts", () => {
  test("names each one-combo alternative and leaves sequences out", () => {
    assert.equal(ariaKeyshortcuts(parseHotkey("Mod+k", mac)), "Meta+K")
    assert.equal(ariaKeyshortcuts(parseHotkey("1", pc)), "1")
    assert.equal(ariaKeyshortcuts(parseHotkey("j, ArrowDown", pc)), "J ArrowDown")
    assert.equal(ariaKeyshortcuts(parseHotkey("g d", pc)), "")
    assert.equal(ariaKeyshortcuts(parseHotkey("Control++", pc)), "Control+Plus")
  })
})

describe("comboLabels", () => {
  test("symbols on Apple platforms, words elsewhere", () => {
    assert.deepEqual(comboLabels("Meta+k", mac), ["⌘", "K"])
    assert.deepEqual(comboLabels("Control+Shift+K", pc), ["Ctrl", "Shift", "K"])
    assert.deepEqual(comboLabels("ArrowUp", pc), ["↑"])
    assert.deepEqual(comboLabels("+", pc), ["+"])
  })
})
