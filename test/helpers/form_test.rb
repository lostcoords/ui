require "test_helper"

module Lostcoords::Ui
  class FormTest < HelperTest
    test "a form is an lc-form with the kit's builder" do
      form = fragment(view.lc_form_with(url: "/codes", method: :get, class: "max-w-md") { |f| f.text_field(:code) }).at_css("form")

      assert_equal %w[lc-form max-w-md], form["class"].split
      assert_equal "get", form["method"]
      assert_nil form["data-slot"]
      assert_equal "lc-input lc-input--outline lc-input--md", form.at_css("input[name=code]")["class"]
    end

    test "card: makes the form the card and gap: makes it a stack" do
      card = fragment(view.lc_form_with(url: "/codes", card: true, padding: :sm) { "" }).at_css("form")
      assert_equal %w[lc-form lc-card lc-card--padding-sm lc-stack lc-stack--inset], card["class"].split
      assert_equal "card", card["data-slot"]

      stack = fragment(view.lc_form_with(url: "/codes", gap: :content) { "" }).at_css("form")
      assert_equal %w[lc-form lc-stack], stack["class"].split
      assert_raises(ArgumentError) { view.lc_form_with(url: "/codes", gap: :huge) { "" } }
      assert_raises(ArgumentError) { view.lc_form_with(url: "/codes", card: true, padding: :xl) { "" } }
    end
  end
end
