// navigate() from helpers/roving_focus.js, run by node's own test runner: node --test test/unit/
//
// The module is plain JavaScript with two tiny imports. It reads a handful of DOM members from the event
// and the items, plus two globals (getComputedStyle for the text direction, Element for the
// editable check). The stand-in below provides exactly those members and throws on anything else,
// so a new DOM dependency in the helper fails here loudly.
import assert from "node:assert/strict"
import { register } from "node:module"
import { afterEach, beforeEach, describe, mock, test } from "node:test"

// The module imports the kit's small helpers (composing, normalize) by their kit names.
register("./kit_imports.mjs", import.meta.url)
const { isTextEntry, navigableItems, navigate, rove } = await import(
  "../../packages/ui/js/helpers/roving_focus.js"
)

class FakeElement {
  constructor({
    label = "",
    ariaLabel = null,
    tagName = "BUTTON",
    type = "",
    disabled = false,
    ariaDisabled = null,
    inert = false,
    rendered = true,
    box = { left: 0, top: 0, width: 40, height: 40 },
    direction = "ltr",
    parent = null,
  } = {}) {
    Object.assign(this, { tagName, type, disabled, inert, rendered, box, direction })
    this.textContent = label
    this.attributes = { "aria-label": ariaLabel, "aria-disabled": ariaDisabled, tabindex: null }
    this.parentElement = parent
    this.isContentEditable = false
    this.focused = 0
    this.writes = 0
  }

  getAttribute(name) {
    if (!(name in this.attributes)) throw new Error(`the stand-in has no attribute ${name}`)
    return this.attributes[name]
  }

  setAttribute(name, value) {
    if (name !== "tabindex") throw new Error(`the stand-in cannot set ${name}`)
    this.attributes[name] = String(value)
    this.writes += 1
  }

  get tabIndex() {
    return Number(this.attributes.tabindex ?? 0)
  }

  set tabIndex(value) {
    this.setAttribute("tabindex", value)
  }

  closest(selector) {
    if (selector !== "[inert]") throw new Error(`the stand-in cannot match ${selector}`)
    for (let element = this; element; element = element.parentElement)
      if (element.inert) return element
    return null
  }

  contains(other) {
    for (let element = other; element; element = element.parentElement)
      if (element === this) return true
    return false
  }

  getClientRects() {
    return this.rendered ? [this.getBoundingClientRect()] : []
  }

  getBoundingClientRect() {
    return this.box
  }

  get offsetWidth() {
    return this.box.width
  }

  get offsetHeight() {
    return this.box.height
  }

  focus() {
    this.focused += 1
  }
}

// A row of items under one parent, named by their labels.
function list(labels, options = {}) {
  const parent = new FakeElement(options.parent)
  return labels.map(
    (label) => new FakeElement({ label, parent, direction: options.direction ?? "ltr" }),
  )
}

// Items laid out as a browser would wrap them: 40px cells, 8px gaps, `columns` to a row.
function grid(count, columns, options = {}) {
  const parent = new FakeElement()
  return Array.from({ length: count }, (_, index) => {
    const column = index % columns
    const visualColumn = options.direction === "rtl" ? columns - 1 - column : column
    return new FakeElement({
      label: String(index),
      parent,
      direction: options.direction ?? "ltr",
      box: {
        left: visualColumn * 48,
        top: Math.floor(index / columns) * 48,
        width: 40,
        height: 40,
      },
    })
  })
}

function keydown(key, target, modifiers = {}) {
  return {
    key,
    target,
    defaultPrevented: false,
    isComposing: false,
    altKey: false,
    metaKey: false,
    ctrlKey: false,
    ...modifiers,
    preventDefault() {
      this.defaultPrevented = true
    },
  }
}

// Presses a key on an item and says where focus went: the item's label, or null.
function press(key, items, from, options, modifiers) {
  const event = keydown(key, from, modifiers)
  const target = navigate(event, items, options)
  return { to: target?.textContent ?? null, target, event }
}

describe("navigate", () => {
  beforeEach(() => {
    globalThis.Element = FakeElement
    globalThis.getComputedStyle = (element) => ({ direction: element.direction })
    mock.timers.enable({ apis: ["setTimeout"] })
  })

  afterEach(() => {
    mock.timers.reset()
    delete globalThis.Element
    delete globalThis.getComputedStyle
  })

  describe("moving in order", () => {
    test("ArrowDown moves to the next item, focuses it and cancels the key", () => {
      const items = list(["one", "two", "three"])
      const { target, event } = press("ArrowDown", items, items[0])
      assert.equal(target, items[1])
      assert.equal(items[1].focused, 1)
      assert.equal(event.defaultPrevented, true)
    })

    test("ArrowUp moves to the previous item", () => {
      const items = list(["one", "two", "three"])
      assert.equal(press("ArrowUp", items, items[2]).to, "two")
    })

    test("a key pressed on an element inside an item moves from that item", () => {
      const items = list(["one", "two", "three"])
      const icon = new FakeElement({ tagName: "SVG", parent: items[1] })
      assert.equal(press("ArrowDown", items, icon).to, "three")
    })

    test("a vertical list ignores ArrowLeft and ArrowRight", () => {
      const items = list(["one", "two", "three"])
      for (const key of ["ArrowLeft", "ArrowRight"]) {
        const { to, event } = press(key, items, items[1])
        assert.equal(to, null)
        assert.equal(event.defaultPrevented, false)
      }
    })

    test("a horizontal list ignores ArrowUp and ArrowDown", () => {
      const items = list(["one", "two", "three"])
      for (const key of ["ArrowUp", "ArrowDown"]) {
        assert.equal(press(key, items, items[1], { orientation: "horizontal" }).to, null)
      }
    })

    test("orientation both takes all four arrows", () => {
      const items = list(["one", "two", "three"])
      const moves = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].map(
        (key) => press(key, items, items[1], { orientation: "both" }).to,
      )
      assert.deepEqual(moves, ["three", "three", "one", "one"])
    })

    test("Home moves to the first item and End to the last", () => {
      const items = list(["one", "two", "three"])
      assert.equal(press("Home", items, items[1]).to, "one")
      assert.equal(press("End", items, items[1]).to, "three")
    })

    test("from outside the list a forward arrow enters at the first item and a backward arrow at the last", () => {
      const items = list(["one", "two", "three"])
      const outside = new FakeElement()
      assert.equal(press("ArrowDown", items, outside).to, "one")
      assert.equal(press("ArrowUp", items, outside).to, "three")
    })

    test("focus: false returns the item without focusing it", () => {
      const items = list(["one", "two"])
      const { target, event } = press("ArrowDown", items, items[0], { focus: false })
      assert.equal(target, items[1])
      assert.equal(items[1].focused, 0)
      assert.equal(event.defaultPrevented, true)
    })
  })

  describe("wrap", () => {
    test("ArrowDown on the last item wraps to the first", () => {
      const items = list(["one", "two", "three"])
      assert.equal(press("ArrowDown", items, items[2]).to, "one")
    })

    test("ArrowUp on the first item wraps to the last", () => {
      const items = list(["one", "two", "three"])
      assert.equal(press("ArrowUp", items, items[0]).to, "three")
    })

    test("with wrap: false the ends stop, and the key is left to the browser", () => {
      const items = list(["one", "two", "three"])
      const down = press("ArrowDown", items, items[2], { wrap: false })
      const up = press("ArrowUp", items, items[0], { wrap: false })
      assert.deepEqual([down.to, up.to], [null, null])
      assert.deepEqual([down.event.defaultPrevented, up.event.defaultPrevented], [false, false])
      assert.deepEqual(
        items.map((item) => item.focused),
        [0, 0, 0],
      )
    })
  })

  describe("a grid across a short last row", () => {
    // Five items, three to a row:
    //   0 1 2
    //   3 4
    const options = { orientation: "grid" }

    test("ArrowDown lands on the item below", () => {
      const items = grid(5, 3)
      assert.equal(press("ArrowDown", items, items[0], options).to, "3")
      assert.equal(press("ArrowDown", items, items[1], options).to, "4")
    })

    test("ArrowDown above the gap lands on the nearest item of the short row", () => {
      const items = grid(5, 3)
      assert.equal(press("ArrowDown", items, items[2], options).to, "4")
    })

    test("ArrowUp from the short row lands on the item above", () => {
      const items = grid(5, 3)
      assert.equal(press("ArrowUp", items, items[4], options).to, "1")
    })

    test("ArrowDown on the last row and ArrowUp on the first go nowhere", () => {
      const items = grid(5, 3)
      const down = press("ArrowDown", items, items[3], options)
      assert.equal(down.to, null)
      assert.equal(down.event.defaultPrevented, false)
      assert.equal(press("ArrowUp", items, items[1], options).to, null)
    })

    test("ArrowRight runs on from the end of one row to the start of the next", () => {
      const items = grid(5, 3)
      assert.equal(press("ArrowRight", items, items[2], options).to, "3")
      assert.equal(press("ArrowLeft", items, items[3], options).to, "2")
    })

    test("a grid does not wrap at its ends", () => {
      const items = grid(5, 3)
      assert.equal(press("ArrowRight", items, items[4], options).to, null)
      assert.equal(press("ArrowLeft", items, items[0], options).to, null)
    })

    test("ArrowDown skips more than one row only when nothing sits in the next", () => {
      const items = grid(7, 3)
      assert.equal(press("ArrowDown", items, items[2], options).to, "5")
      assert.equal(press("ArrowDown", items, items[5], options).to, "6")
    })

    test("Ctrl+Home and Ctrl+End reach the corners of a grid", () => {
      const items = grid(5, 3)
      assert.equal(press("Home", items, items[4], options, { ctrlKey: true }).to, "0")
      assert.equal(press("End", items, items[0], options, { ctrlKey: true }).to, "4")
    })

    test("a column-flow grid moves in order on ArrowDown and across on ArrowRight", () => {
      // Three rows to a column:
      //   0 3
      //   1 4
      //   2
      const parent = new FakeElement()
      const items = Array.from(
        { length: 5 },
        (_, index) =>
          new FakeElement({
            label: String(index),
            parent,
            box: { left: Math.floor(index / 3) * 48, top: (index % 3) * 48, width: 40, height: 40 },
          }),
      )
      const column = { orientation: "grid", flow: "column" }
      assert.equal(press("ArrowDown", items, items[2], column).to, "3")
      assert.equal(press("ArrowRight", items, items[1], column).to, "4")
      assert.equal(press("ArrowRight", items, items[2], column).to, "4")
      assert.equal(press("ArrowLeft", items, items[4], column).to, "1")
    })
  })

  describe("right to left", () => {
    test("in a horizontal list ArrowLeft moves to the next item and ArrowRight to the previous", () => {
      const items = list(["one", "two", "three"], { direction: "rtl" })
      const options = { orientation: "horizontal" }
      assert.equal(press("ArrowLeft", items, items[0], options).to, "two")
      assert.equal(press("ArrowRight", items, items[1], options).to, "one")
    })

    test("ArrowLeft on the last item wraps to the first", () => {
      const items = list(["one", "two", "three"], { direction: "rtl" })
      assert.equal(press("ArrowLeft", items, items[2], { orientation: "horizontal" }).to, "one")
    })

    test("ArrowUp and ArrowDown keep their direction", () => {
      const items = list(["one", "two", "three"], { direction: "rtl" })
      assert.equal(press("ArrowDown", items, items[0]).to, "two")
      assert.equal(press("ArrowUp", items, items[1]).to, "one")
    })

    test("in a grid ArrowLeft moves on in order and ArrowDown still lands on the item below", () => {
      // Mirrored on screen:
      //   2 1 0
      //     4 3
      const items = grid(5, 3, { direction: "rtl" })
      const options = { orientation: "grid" }
      assert.equal(press("ArrowLeft", items, items[2], options).to, "3")
      assert.equal(press("ArrowRight", items, items[3], options).to, "2")
      assert.equal(press("ArrowDown", items, items[0], options).to, "3")
      assert.equal(press("ArrowDown", items, items[2], options).to, "4")
    })
  })

  describe("typeahead", () => {
    const options = { typeahead: true }
    const cities = () => list(["Amsterdam", "Bali", "Berlin", "Bogota", "Cairo"])

    test("a letter moves to the next item that starts with it", () => {
      const items = cities()
      assert.equal(press("c", items, items[0], options).to, "Cairo")
    })

    test("the match ignores case, on both sides", () => {
      const items = cities()
      assert.equal(press("C", items, items[0], options).to, "Cairo")
    })

    test("repeating one letter cycles through the items that start with it, and round again", () => {
      const items = cities()
      const first = press("b", items, items[0], options)
      const second = press("b", items, first.target, options)
      const third = press("b", items, second.target, options)
      const fourth = press("b", items, third.target, options)
      assert.deepEqual(
        [first.to, second.to, third.to, fourth.to],
        ["Bali", "Berlin", "Bogota", "Bali"],
      )
    })

    test("letters typed quickly match the whole prefix", () => {
      const items = cities()
      const first = press("b", items, items[0], options)
      const second = press("o", items, first.target, options)
      assert.deepEqual([first.to, second.to], ["Bali", "Bogota"])
    })

    test("a prefix the current item still matches keeps focus on it", () => {
      const items = cities()
      const first = press("b", items, items[0], options)
      const second = press("a", items, first.target, options)
      assert.deepEqual([first.to, second.to], ["Bali", "Bali"])
    })

    test("after half a second the typed text starts again", () => {
      const items = cities()
      const first = press("b", items, items[0], options)
      mock.timers.tick(499)
      const second = press("o", items, first.target, options)
      mock.timers.tick(500)
      const third = press("a", items, second.target, options)
      assert.deepEqual([first.to, second.to, third.to], ["Bali", "Bogota", "Amsterdam"])
    })

    test("a letter no item starts with moves nowhere and is left to the browser", () => {
      const items = cities()
      const { to, event } = press("z", items, items[0], options)
      assert.equal(to, null)
      assert.equal(event.defaultPrevented, false)
    })

    test("a space starts no search, so it can still activate the item", () => {
      const items = list(["New York", "New Delhi"])
      const { to, event } = press(" ", items, items[0], options)
      assert.equal(to, null)
      assert.equal(event.defaultPrevented, false)
    })

    test("a space inside a word being typed is part of the prefix", () => {
      const items = list(["Newark", "New York", "New Delhi"])
      let at = items[0]
      for (const key of ["n", "e", "w", " ", "d"]) at = press(key, items, at, options).target
      assert.equal(at.textContent, "New Delhi")
    })

    test("aria-label is matched before the text", () => {
      const parent = new FakeElement()
      const items = [
        new FakeElement({ label: "One", parent }),
        new FakeElement({ label: "", ariaLabel: "Settings", parent }),
      ]
      assert.equal(press("s", items, items[0], options).target, items[1])
    })

    test("named keys such as Enter and Escape are not searched", () => {
      const items = list(["Enter the code", "Escape room"])
      assert.equal(press("Enter", items, items[1], options).to, null)
      assert.equal(press("Escape", items, items[0], options).to, null)
    })

    test("letters do nothing unless typeahead is on", () => {
      const items = cities()
      assert.equal(press("c", items, items[0]).to, null)
    })

    test("Ctrl with a letter is left to the browser", () => {
      const items = cities()
      assert.equal(press("c", items, items[0], options, { ctrlKey: true }).to, null)
    })
  })

  describe("an IME composition", () => {
    test("keys pressed while composing are ignored: no move, no focus, not cancelled", () => {
      const items = list(["あおもり", "いわて", "うつのみや"])
      for (const key of ["ArrowDown", "Home", "い", "Process"]) {
        const { to, event } = press(
          key,
          items,
          items[0],
          { typeahead: true },
          { isComposing: true },
        )
        assert.equal(to, null, key)
        assert.equal(event.defaultPrevented, false, key)
      }
      assert.deepEqual(
        items.map((item) => item.focused),
        [0, 0, 0],
      )
    })

    test("a composition leaves no typed text behind", () => {
      const items = list(["Amsterdam", "Bali", "Bogota"])
      press("b", items, items[0], { typeahead: true }, { isComposing: true })
      assert.equal(press("o", items, items[0], { typeahead: true }).to, null)
    })

    test("the committed character searches once composing has ended", () => {
      const items = list(["あおもり", "いわて", "うつのみや"])
      assert.equal(press("う", items, items[0], { typeahead: true }).to, "うつのみや")
    })

    test("hiragana finds katakana, and a full-width letter finds a Latin one", () => {
      const labels = ["アイス", "カフェ", "ｺｰﾋｰ", "Ｔea"]
      for (const [key, found] of [["か", "カフェ"], ["こ", "ｺｰﾋｰ"], ["ｔ", "Ｔea"]]) {
        const items = list(labels)
        assert.equal(press(key, items, items[0], { typeahead: true }).to, found)
      }
    })

    test("an item typed by keyCode 229 is the input method's, and searches nothing", () => {
      const items = list(["あおもり", "いわて"])
      assert.equal(press("い", items, items[0], { typeahead: true }, { keyCode: 229 }).to, null)
    })
  })

  describe("items that cannot take focus", () => {
    test("a disabled item is skipped", () => {
      const items = list(["one", "two", "three"])
      items[1].disabled = true
      assert.equal(press("ArrowDown", items, items[0]).to, "three")
    })

    test("an aria-disabled item is skipped", () => {
      const items = list(["one", "two", "three"])
      items[1].attributes["aria-disabled"] = "true"
      assert.equal(press("ArrowDown", items, items[0]).to, "three")
    })

    test("aria-disabled=false does not skip the item", () => {
      const items = list(["one", "two", "three"])
      items[1].attributes["aria-disabled"] = "false"
      assert.equal(press("ArrowDown", items, items[0]).to, "two")
    })

    test("an inert item is skipped", () => {
      const items = list(["one", "two", "three"])
      items[1].inert = true
      assert.equal(press("ArrowDown", items, items[0]).to, "three")
    })

    test("an item inside an inert ancestor is skipped", () => {
      const live = list(["one", "two"])
      const inert = list(["three", "four"], { parent: { inert: true } })
      assert.equal(press("ArrowDown", [...live, ...inert], live[1]).to, "one")
    })

    test("an item that is not rendered is skipped", () => {
      const items = list(["one", "two", "three"])
      items[2].rendered = false
      assert.equal(press("ArrowDown", items, items[1]).to, "one")
    })

    test("Home, End and typeahead skip them too", () => {
      const items = list(["Bali", "Berlin", "Bogota", "Brno"])
      items[0].disabled = true
      items[3].inert = true
      assert.equal(press("Home", items, items[2]).to, "Berlin")
      assert.equal(press("End", items, items[1]).to, "Bogota")
      assert.equal(press("b", items, items[2], { typeahead: true }).to, "Berlin")
    })

    test("a list with nothing to focus handles no key", () => {
      const items = list(["one", "two"])
      for (const item of items) item.disabled = true
      const { to, event } = press("ArrowDown", items, items[0])
      assert.equal(to, null)
      assert.equal(event.defaultPrevented, false)
    })

    test("navigableItems returns the focusable items in order", () => {
      const items = list(["one", "two", "three", "four"])
      items[0].disabled = true
      items[2].inert = true
      assert.deepEqual(
        navigableItems(items).map((item) => item.textContent),
        ["two", "four"],
      )
    })
  })

  describe("keys it leaves alone", () => {
    test("a key something else already handled", () => {
      const items = list(["one", "two"])
      assert.equal(press("ArrowDown", items, items[0], {}, { defaultPrevented: true }).to, null)
    })

    test("Alt and Meta chords", () => {
      const items = list(["one", "two"])
      assert.equal(press("ArrowDown", items, items[0], {}, { altKey: true }).to, null)
      assert.equal(press("ArrowDown", items, items[0], {}, { metaKey: true }).to, null)
    })

    test("Ctrl with an arrow, and Ctrl+Home or Ctrl+End outside a grid", () => {
      const items = list(["one", "two", "three"])
      for (const key of ["ArrowDown", "Home", "End"]) {
        assert.equal(press(key, items, items[1], {}, { ctrlKey: true }).to, null, key)
      }
    })

    test("Tab, Enter and Escape", () => {
      const items = list(["one", "two"])
      for (const key of ["Tab", "Enter", "Escape"])
        assert.equal(press(key, items, items[0]).to, null, key)
    })
  })

  describe("inside a text field", () => {
    const field = (items) => new FakeElement({ tagName: "INPUT", type: "text", parent: items[0] })

    test("ArrowLeft, ArrowRight, Home and End move the caret, not focus", () => {
      const items = list(["one", "two", "three"])
      for (const key of ["ArrowLeft", "ArrowRight", "Home", "End"]) {
        const { to, event } = press(key, items, field(items), { orientation: "both" })
        assert.equal(to, null, key)
        assert.equal(event.defaultPrevented, false, key)
      }
    })

    test("ArrowDown still moves to the next item", () => {
      const items = list(["one", "two", "three"])
      assert.equal(press("ArrowDown", items, field(items)).to, "two")
    })

    test("typed letters go to the field, not to typeahead", () => {
      const items = list(["one", "two", "three"])
      assert.equal(press("t", items, field(items), { typeahead: true }).to, null)
    })

    test("a checkbox is not a text field: its arrows move focus", () => {
      const items = list(["one", "two", "three"])
      const checkbox = new FakeElement({ tagName: "INPUT", type: "checkbox", parent: items[0] })
      assert.equal(press("ArrowRight", items, checkbox, { orientation: "horizontal" }).to, "two")
    })
  })
})

describe("rove", () => {
  test("only the current item stays in the Tab order", () => {
    const items = [new FakeElement(), new FakeElement(), new FakeElement()]
    rove(items, items[1])
    assert.deepEqual(
      items.map((item) => item.tabIndex),
      [-1, 0, -1],
    )
  })

  // Each tabindex write restyles its item, which in a catalog of two thousand options was most of a
  // move's cost.
  test("a move writes the tabindex of the old and the new stop only", () => {
    const items = Array.from({ length: 6 }, () => new FakeElement())
    rove(items, items[1])
    for (const item of items) item.writes = 0
    rove(items, items[4])
    assert.deepEqual(
      items.map((item) => item.writes),
      [0, 1, 0, 0, 1, 0],
    )
    rove(items, items[4])
    assert.equal(
      items.reduce((sum, item) => sum + item.writes, 0),
      2,
    )
  })

  // A button reads tabIndex 0 without the attribute; the stop is still written, since keepStop finds
  // it by its attribute.
  test("the stop is marked even where tabIndex already reads 0", () => {
    const items = [new FakeElement(), new FakeElement()]
    rove(items, items[0])
    assert.deepEqual(
      items.map((item) => item.getAttribute("tabindex")),
      ["0", "-1"],
    )
  })
})

describe("isTextEntry", () => {
  beforeEach(() => {
    globalThis.Element = FakeElement
  })

  afterEach(() => {
    delete globalThis.Element
  })

  test("text fields, text areas, selects and editable content take typing", () => {
    const editable = new FakeElement({ tagName: "DIV" })
    editable.isContentEditable = true
    for (const element of [
      new FakeElement({ tagName: "INPUT", type: "text" }),
      new FakeElement({ tagName: "INPUT", type: "search" }),
      new FakeElement({ tagName: "INPUT", type: "date" }),
      new FakeElement({ tagName: "TEXTAREA" }),
      new FakeElement({ tagName: "SELECT" }),
      editable,
    ])
      assert.equal(isTextEntry(element), true, `${element.tagName} ${element.type}`)
  })

  test("buttons, choices, sliders and non-elements do not", () => {
    for (const element of [
      new FakeElement({ tagName: "BUTTON" }),
      new FakeElement({ tagName: "INPUT", type: "checkbox" }),
      new FakeElement({ tagName: "INPUT", type: "radio" }),
      new FakeElement({ tagName: "INPUT", type: "range" }),
      new FakeElement({ tagName: "INPUT", type: "submit" }),
      new FakeElement({ tagName: "INPUT", type: "file" }),
      null,
    ])
      assert.equal(isTextEntry(element), false, `${element?.tagName} ${element?.type}`)
  })
})
