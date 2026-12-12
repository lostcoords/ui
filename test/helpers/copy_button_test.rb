require "test_helper"

module Lostcoords::Ui
  class CopyButtonTest < HelperTest
    test "a copy button carries its value, one content and a status region" do
      root = fragment(view.lc_copy_button("Copy link", value: "https://example.com/a?b=<c>", copied_label: "Copied", error_label: "Try again", reset_after: 1500)).at_css("[data-slot=copy]")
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
      root = fragment(view.lc_copy_button("Copy snippet", source: "snippet", icon_only: true, size: :sm, button_attributes: { disabled: true })).at_css("[data-slot=copy]")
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
      root = fragment(view.lc_copy_button(share: { title: "Fieldwork", text: "", url: "https://example.com/p/1" })).at_css("[data-slot=copy]")

      assert_equal({ "title" => "Fieldwork", "url" => "https://example.com/p/1" }, JSON.parse(root["data-lc-copy-share"]))
      assert_equal "https://example.com/p/1", root["data-lc-copy-value"]
      assert_equal "Share", root.at_css("button")["aria-label"]
      assert_equal "Share", root.at_css("[data-slot=copy-content]")["data-idle"]
      assert_equal "https://example.com/a", fragment(view.lc_copy_button(share: { url: "https://example.com/b" }, value: "https://example.com/a")).at_css("[data-slot=copy]")["data-lc-copy-value"]
      assert_equal "Hello", fragment(view.lc_copy_button(share: { "text" => "Hello" })).at_css("[data-slot=copy]")["data-lc-copy-value"]
      assert_nil fragment(view.lc_copy_button(value: "a")).at_css("[data-slot=copy]")["data-lc-copy-share"]
    end

    test "share: takes a title, a text and a URL, with a text or a URL" do
      assert_raises(ArgumentError) { view.lc_copy_button(share: "https://example.com") }
      assert_raises(ArgumentError) { view.lc_copy_button(share: { title: "Only a title" }) }
      assert_raises(ArgumentError) { view.lc_copy_button(share: { url: "https://example.com", files: [] }) }
      assert_raises(ArgumentError) { view.lc_copy_button(share: { url: "https://example.com" }, source: "a", value: "b") }
    end

    test "copied_status: is what the status reads, and the visible labels stay as they were" do
      root = fragment(view.lc_copy_button("Share", share: { url: "https://example.com" }, copied_status: "Link copied")).at_css("[data-slot=copy]")

      assert_equal "Link copied", root.at_css("[role=status]")["data-copied"]
      assert_equal "Copied", root.at_css("[data-slot=copy-content]")["data-copied"]
      plain = fragment(view.lc_copy_button("Copy", value: "a", copied_label: "Done")).at_css("[role=status]")
      assert_equal "Done", plain["data-copied"]
    end

    test "a value has a hidden read-only field for the text the clipboard refuses, and a source none" do
      root = fragment(view.lc_copy_button("Copy", value: "a", size: :sm)).at_css("[data-slot=copy]")
      field = root.at_css("input[data-slot=copy-fallback]")

      assert_equal %w[readonly hidden], %w[readonly hidden].select { |name| field.key?(name) }
      assert_equal %w[lc-input lc-input--sm], field["class"].split
      assert_equal "Text to copy", field["aria-label"]
      assert_nil field["name"]
      assert_nil fragment(view.lc_copy_button("Copy", source: "link")).at_css("[data-slot=copy-fallback]")
    end

    test "keep_label: leaves the other states' labels to the status, so none holds the button wider" do
      root = fragment(view.lc_copy_button("Share", share: { url: "https://example.com" }, copied_label: "Link copied", error_label: "Try again", keep_label: true)).at_css("[data-slot=copy]")
      content = root.at_css("[data-slot=copy-content]")

      assert_equal "Share", content["data-idle"]
      assert_nil content["data-copied"]
      assert_nil content["data-error"]
      assert_equal "Link copied", root.at_css("[role=status]")["data-copied"]
      assert_nothing_raised { view.lc_copy_button("Share", value: "a", keep_label: true, icon_only_until: :sm) }
      assert_raises(ArgumentError) { view.lc_copy_button("Share", value: "a", keep_label: true, icon_only: true) }
    end

    test "block: fills the row with the button itself" do
      root = fragment(view.lc_copy_button("Share", share: { url: "https://example.com" }, block: true, variant: :primary)).at_css("[data-slot=copy]")

      assert_equal %w[lc-copy lc-copy--block], root["class"].split
      assert_equal %w[lc-button lc-button--primary lc-button--md lc-button--block], root.at_css("button")["class"].split
      assert_raises(ArgumentError) { view.lc_copy_button("Copy", value: "a", block: true, icon_only: true) }
      assert_raises(ArgumentError) { view.lc_copy_button("Copy", value: "a", block: true, icon_only_until: :sm) }
      assert_raises(ArgumentError) { view.lc_copy_button("Copy", value: "a", icon_only: true, icon_only_until: :sm) }
      error = assert_raises(ArgumentError) { view.lc_copy_button("Copy", value: "a", icon_only: :narrow) }
      assert_includes error.message, "icon_only_until: :sm"
    end

    test "icon_only_until: names the breakpoint" do
      %i[sm md lg].each { |bp| assert_includes fragment(view.lc_copy_button("Copy", value: "a", icon_only_until: bp)).at_css("[data-slot=copy]")["class"].split, "lc-copy--icon-until-#{bp}" }
      assert_raises(ArgumentError) { view.lc_copy_button("Copy", value: "a", icon_only_until: :xl) }
    end

    test "icon: picks the resting icon, and icon_only_until: keeps the label for wider screens" do
      root = fragment(view.lc_copy_button("Invite", share: { url: "https://example.com/join" }, icon: "user-plus", icon_only_until: :sm)).at_css("[data-slot=copy]")
      button = root.at_css("button")
      idle = root.at_css("path[data-copy-state=idle]")

      assert_equal %w[lc-copy lc-copy--icon-until-sm], root["class"].split
      assert_equal %w[lc-button lc-button--secondary lc-button--md], button["class"].split
      assert_equal "Invite", button["aria-label"]
      assert_equal "Invite", root.at_css("[data-slot=copy-text]").text
      assert_equal Icons.fetch("user-plus", :outline).fetch("body")[/ d="([^"]+)"/, 1], idle["d"]
      assert_equal 1, root.css("path[data-copy-state=copied]").size
      assert_raises(ArgumentError) { view.lc_copy_button("Copy", value: "a", icon: "not-an-icon") }
      assert_raises(ArgumentError) { view.lc_copy_button("Copy", value: "a", icon_only: :wide) }
    end

    test "it needs exactly one source, a label and a positive reset" do
      assert_raises(ArgumentError) { view.lc_copy_button("Copy") }
      assert_raises(ArgumentError) { view.lc_copy_button("Copy", value: "a", source: "b") }
      assert_raises(ArgumentError) { view.lc_copy_button("Copy", source: "") }
      assert_raises(ArgumentError) { view.lc_copy_button("Copy", value: "a", reset_after: 0) }
      assert_raises(ArgumentError) { view.lc_copy_button("Copy", value: "a", button_attributes: { aria: { label: "" } }) }
      assert_equal "Copy", fragment(view.lc_copy_button(value: "a")).at_css("button")["aria-label"]
    end

    test "class: and the other attributes land on the root, and button_attributes: on the button" do
      root = fragment(view.lc_copy_button("Copy", value: "a", id: "copy", class: "ms-auto", lang: "ja", button_attributes: { class: "w-full", form: "f" })).at_css("#copy")

      assert_equal %w[copy ja], [ root["data-slot"], root["lang"] ]
      assert_equal %w[lc-copy ms-auto], root["class"].split
      assert_equal %w[f w-full], root.at_css("button").then { [ it["form"], it["class"].split.last ] }
      assert_match(/lc_copy_button has no disabled: option/, assert_raises(ArgumentError) { view.lc_copy_button("Copy", value: "a", disabled: true) }.message)
    end

    test "labels follow the view locale" do
      I18n.with_locale(:ja) do
        button = fragment(view.lc_copy_button(value: "a")).at_css("button")
        assert_equal "コピー", button["aria-label"]
      end
    end
  end
end
