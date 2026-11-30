require "test_helper"

module Lostcoords::Ui
  class CopyButtonTest < HelperTest
    test "a copy button carries its value, its three contents and a status region" do
      root = fragment(view.lc_copy_button("Copy link", value: "https://example.com/a?b=<c>", copied_label: "Copied", error_label: "Try again", reset_after: 1500)).at_css("[data-slot=copy-button]")
      button = root.at_css("button")

      assert_equal "lc-copy", root["class"]
      assert_equal "lc-copy", root["data-controller"]
      assert_equal "idle", root["data-state"]
      assert_equal "https://example.com/a?b=<c>", root["data-lc-copy-value-value"]
      assert_equal "1500", root["data-lc-copy-reset-after-value"]
      assert_equal "button", button["type"]
      assert_equal "Copy link", button["aria-label"]
      assert_equal "lc-copy#copy", button["data-action"]
      assert_equal %w[lc-button lc-button--secondary lc-button--md], button["class"].split
      assert_equal %w[idle copied error], button.css("[data-slot=copy-content]").map { |content| content["data-copy-state"] }
      assert_equal [ "Copy link", "Copied", "Try again" ], button.css("[data-slot=copy-content]").map { |content| content.text.strip }
      assert_equal %w[true] * 3, button.css("[data-slot=copy-content]").map { |content| content["aria-hidden"] }
      assert_equal "status", root.at_css("[data-lc-copy-target=status]")["role"]
    end

    test "icon_only: is an icon button, ghost by default, that keeps its name and state" do
      root = fragment(view.lc_copy_button(source: "snippet", icon_only: true, size: :sm, disabled: true, aria: { label: "Copy snippet" })).at_css("[data-slot=copy-button]")
      button = root.at_css("button")

      assert_equal "snippet", root["data-lc-copy-source-value"]
      assert_nil root["data-lc-copy-value-value"]
      assert_equal %w[lc-icon-button lc-icon-button--ghost lc-icon-button--sm], button["class"].split
      assert_equal "Copy snippet", button["aria-label"]
      assert button.key?("disabled")
      assert_empty button.text.strip
      assert_includes fragment(view.lc_copy_button(value: "x", icon_only: true, variant: :secondary)).at_css("button")["class"].split, "lc-icon-button--secondary"
    end

    test "it needs exactly one source, a label and a positive reset" do
      assert_raises(ArgumentError) { view.lc_copy_button("Copy") }
      assert_raises(ArgumentError) { view.lc_copy_button("Copy", value: "a", source: "b") }
      assert_raises(ArgumentError) { view.lc_copy_button("Copy", source: "") }
      assert_raises(ArgumentError) { view.lc_copy_button("Copy", value: "a", reset_after: 0) }
      assert_raises(ArgumentError) { view.lc_copy_button("Copy", value: "a", aria: { label: "" }) }
      assert_equal "Copy", fragment(view.lc_copy_button(value: "a")).at_css("button")["aria-label"]
    end

    test "labels follow the view locale" do
      I18n.with_locale(:ja) do
        button = fragment(view.lc_copy_button(value: "a")).at_css("button")
        assert_equal "コピー", button["aria-label"]
      end
    end
  end
end
