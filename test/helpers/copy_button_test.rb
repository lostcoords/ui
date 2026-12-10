require "test_helper"

module Lostcoords::Ui
  class CopyButtonTest < HelperTest
    test "a copy button carries its value, one content and a status region" do
      root = fragment(view.lc_copy_button("Copy link", value: "https://example.com/a?b=<c>", copied_label: "Copied", error_label: "Try again", reset_after: 1500)).at_css("[data-slot=copy-button]")
      button = root.at_css("button")
      content = button.at_css("> [data-slot=copy-content]")

      assert_equal "lc-copy", root["class"]
      assert_equal "idle", root["data-state"]
      assert_equal "https://example.com/a?b=<c>", root["data-lc-copy-value"]
      assert_equal "1500", root["data-lc-copy-reset-after"]
      assert_equal "button", button["type"]
      assert_equal "Copy link", button["aria-label"]
      assert_equal %w[lc-button lc-button--secondary lc-button--md], button["class"].split
      assert_equal 1, button.css("[data-slot=copy-content]").size
      assert_equal "true", content["aria-hidden"]
      assert_equal "Copy link", content.text.strip
      assert_equal [ "Copy link", "Copied", "Try again" ], %w[data-idle data-copied data-error].map { |name| content[name] }
      assert_equal %w[idle copied error], content.css("svg path").map { |path| path["data-copy-state"] }
      assert_equal 1, content.css("svg").size
      assert_equal "status", root.at_css("[data-lc-copy-status]")["role"]
    end

    # The document's listener copies from every copy button, so a button carries no Stimulus wiring
    # for Stimulus to connect.
    test "a copy button carries no controller or actions" do
      html = fragment(view.lc_copy_button("Copy", value: "a"))

      assert_empty html.css("[data-controller], [data-action]")
      assert_empty html.css("*").flat_map { |node| node.attributes.keys.grep(/\Adata-lc-copy-.*-(value|target)\z/) }
    end

    test "icon_only: is an icon button, ghost by default, that keeps its name and state" do
      root = fragment(view.lc_copy_button(source: "snippet", icon_only: true, size: :sm, disabled: true, aria: { label: "Copy snippet" })).at_css("[data-slot=copy-button]")
      button = root.at_css("button")

      assert_equal "snippet", root["data-lc-copy-source"]
      assert_nil root["data-lc-copy-value"]
      assert_equal %w[lc-icon-button lc-icon-button--ghost lc-icon-button--sm], button["class"].split
      assert_equal "Copy snippet", button["aria-label"]
      assert button.key?("disabled")
      assert_empty button.text.strip
      assert_includes fragment(view.lc_copy_button(value: "x", icon_only: true, variant: :secondary)).at_css("button")["class"].split, "lc-icon-button--secondary"
    end

    test "share: carries what the share sheet takes, copies its URL, and is named Share" do
      root = fragment(view.lc_copy_button(share: { title: "Fieldwork", text: "", url: "https://example.com/p/1" })).at_css("[data-slot=copy-button]")

      assert_equal({ "title" => "Fieldwork", "url" => "https://example.com/p/1" }, JSON.parse(root["data-lc-copy-share"]))
      assert_equal "https://example.com/p/1", root["data-lc-copy-value"]
      assert_equal "Share", root.at_css("button")["aria-label"]
      assert_equal "Share", root.at_css("[data-slot=copy-content]")["data-idle"]
      assert_equal "https://example.com/a", fragment(view.lc_copy_button(share: { url: "https://example.com/b" }, value: "https://example.com/a")).at_css("[data-slot=copy-button]")["data-lc-copy-value"]
      assert_equal "Hello", fragment(view.lc_copy_button(share: { "text" => "Hello" })).at_css("[data-slot=copy-button]")["data-lc-copy-value"]
      assert_nil fragment(view.lc_copy_button(value: "a")).at_css("[data-slot=copy-button]")["data-lc-copy-share"]
    end

    test "share: takes a title, a text and a URL, with a text or a URL" do
      assert_raises(ArgumentError) { view.lc_copy_button(share: "https://example.com") }
      assert_raises(ArgumentError) { view.lc_copy_button(share: { title: "Only a title" }) }
      assert_raises(ArgumentError) { view.lc_copy_button(share: { url: "https://example.com", files: [] }) }
      assert_raises(ArgumentError) { view.lc_copy_button(share: { url: "https://example.com" }, source: "a", value: "b") }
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
