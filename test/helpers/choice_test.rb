require "test_helper"

module Lostcoords::Ui
  class ChoiceTest < HelperTest
    test "class: places the label, and the input takes its own attributes, id:, aria: and input_attributes:" do
      label = fragment(view.lc_switch("Public", name: "public", id: "public", class: "col-span-2", data: { role: "row" }, disabled: true, form: "settings",
        aria: { describedby: "public-note" }, input_attributes: { data: { action: "change->settings#save" } })).at_css("label")
      input = label.at_css("input[type=checkbox]")

      assert_equal [ %w[lc-choice col-span-2], "row" ], [ label["class"].split, label["data-role"] ]
      assert_equal %w[public settings change->settings#save], [ input["id"], input["form"], input["data-action"] ]
      assert_equal "public-note", input["aria-describedby"]
      assert input.key?("disabled")
      assert_nil label["data-action"]
    end
  end
end
