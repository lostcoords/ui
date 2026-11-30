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

    test "lc_form_with takes form_with's own options, html: among them" do
      form = fragment(view.lc_form_with(url: "/projects", scope: :project, method: :patch, html: { class: "m-0", hidden: true, data: { turbo_frame: "_top" } }, class: "grid", data: { controller: "x" }) { "" }).at_css("form")

      assert_equal %w[lc-form m-0 grid], form["class"].split
      assert_equal [ "_top", "x", true ], [ form["data-turbo-frame"], form["data-controller"], form.key?("hidden") ]
      assert_equal "patch", form.at_css("input[name=_method]")["value"]
    end
  end
end
