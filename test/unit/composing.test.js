// helpers/composing.js: which key presses an input method owns.
import assert from "node:assert/strict"
import test from "node:test"
import { composing } from "../../packages/ui/js/helpers/composing.js"

test("a key is the input method's while isComposing is set, or when it is keyCode 229, Safari's Enter that ends a composition", () => {
  assert.equal(composing({ isComposing: true, keyCode: 13 }), true)
  assert.equal(composing({ isComposing: false, keyCode: 229 }), true)
  assert.equal(composing({ isComposing: false, keyCode: 13 }), false)
})
