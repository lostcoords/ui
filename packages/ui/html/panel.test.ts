import { describe, expect, test } from "bun:test"
import { lcMenuTriggerAttributes, lcPopoverTriggerAttributes } from "./components/panel_trigger.tsx"

// lc_menu_trigger_attributes and lc_popover_trigger_attributes return attributes, not markup, so
// spec/cases holds neither; these hold what the Ruby helpers write.
describe("trigger attributes", () => {
  test("a menu's wire an element to open it", () => {
    expect(lcMenuTriggerAttributes({ id: "card-actions" })).toEqual({
      "aria-haspopup": "menu",
      "aria-expanded": "false",
      "aria-controls": "card-actions",
      "data-lc-menu-target": "trigger",
      "data-action": "lc-menu#toggle",
    })
  })

  test("a popover's name the dialog it opens, and add up with the caller's", () => {
    expect(
      lcPopoverTriggerAttributes({
        id: "row-panel",
        class: "mine",
        data: { action: "click->x#y" },
      }),
    ).toEqual({
      class: "mine",
      "aria-haspopup": "dialog",
      "aria-expanded": "false",
      "aria-controls": "row-panel",
      "data-action": "click->x#y lc-popover#toggle",
      "data-lc-popover-target": "trigger",
    })
  })

  test("an id is needed", () => {
    expect(() => lcMenuTriggerAttributes({ id: "" })).toThrow("id must not be blank")
  })
})
