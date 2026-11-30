require "test_helper"

module Lostcoords::Ui
  class TextareaTest < HelperTest
    test "textareas escape their content" do
      assert_equal "A & B", fragment(view.lc_textarea("A & B", name: "notes")).at_css("textarea").text.delete_prefix("\n")
    end
  end
end
