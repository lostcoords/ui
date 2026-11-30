require "test_helper"

module Lostcoords::Ui
  class FormTest < HelperTest
    test "card and gap make the form itself the card or stack" do
      card = fragment(view.lc_form_with(url: "/codes", method: :get, card: true, class: "max-w-md") { "" }).at_css("form")
      assert_equal "card", card["data-slot"]
      assert_equal "get", card["method"]
      assert_empty %w[lc-card max-w-md] - card["class"].split
      stack = fragment(view.lc_form_with(url: "/codes", gap: :content) { "" }).at_css("form")
      assert_equal "lc-stack", stack["class"]
      assert_nil stack["data-slot"]
      assert_nil fragment(view.lc_form_with(url: "/codes") { "" }).at_css("form")["class"]
    end
  end
end
