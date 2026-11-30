require "test_helper"

module Lostcoords::Ui
  class TextareaTest < HelperTest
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
