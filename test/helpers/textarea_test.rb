require "test_helper"

module Lostcoords::Ui
  class TextareaTest < HelperTest
    test "char_count: wraps the textarea in a counter span that describes it, and class: moves to the span" do
      root = fragment(view.lc_textarea("Hi", name: "bio", id: "bio", maxlength: 200, rows: 3, class: "mt-2", char_count: true)).at_css("span.lc-char-count")
      area = root.at_css("textarea")

      assert_equal %w[mt-2 lc-textarea], [ root["class"].split.last, area["class"] ]
      assert_equal [ "bio-count", "input", "200", "3" ], [ area["aria-describedby"], area["data-lc-char-count-target"], area["maxlength"], area["rows"] ]
      assert_equal "bio-count", root.at_css("output")["id"]
      assert_nil fragment(view.lc_textarea(name: "bio")).at_css(".lc-char-count")
      assert_equal "2 / 200", root.at_css("output").text
      assert_equal "0", fragment(view.lc_textarea(name: "bio", char_count: true)).at_css("output").text
    end

    test "focus_on_load: marks the textarea for helpers/autofocus" do
      assert_equal "", fragment(view.lc_textarea(name: "bio", focus_on_load: true)).at_css("textarea")["data-lc-autofocus"]
      assert_equal "initial", fragment(view.lc_textarea(name: "bio", focus_on_load: :initial)).at_css("textarea")["data-lc-autofocus"]
    end

    test "the text is content, value: or a block, and is escaped" do
      area = fragment(view.lc_textarea("<b>Notes</b>", name: "notes", rows: 4)).at_css("textarea")
      assert_equal %w[notes 4 lc-textarea textarea], [ area["name"], area["rows"], area["class"], area["data-slot"] ]
      assert_equal "<b>Notes</b>", area.text.strip

      assert_equal "Hello", fragment(view.lc_textarea(name: "notes", value: "Hello")).at_css("textarea").text.strip
      assert_nil fragment(view.lc_textarea(name: "notes", value: "Hello")).at_css("textarea")["value"]
      assert_equal "Block", render('<%= lc_textarea(name: "notes") do %>Block<% end %>').at_css("textarea").text.strip
      assert_raises(ArgumentError) { view.lc_textarea("a", value: "b") }
    end

    test "autogrow: lets the field grow with its text" do
      assert_equal %w[lc-textarea lc-textarea--autogrow], fragment(view.lc_textarea(name: "notes", autogrow: true)).at_css("textarea")["class"].split
    end
  end
end
