require "test_helper"

module Lostcoords::Ui
  class EmojiPickerTest < HelperTest
    test "emoji pickers preserve Rails form names and extend runtime attributes" do
      form = ActionView::Helpers::FormBuilder.new(:project, nil, view, {})
      html = fragment(view.lc_emoji_picker(form: form, field: :emoji, label: "Choose a symbol", catalog_url: "/emoji-catalog", quick: [ "✨" ], id: "symbol", data: { controller: "autosave", action: "change->autosave#save" }))
      assert_equal "lc-emoji-picker autosave", html.at_css("#symbol")["data-controller"]
      assert_equal "project[emoji]", html.at_css("input[type=hidden]")["name"]
      assert_equal "/emoji-catalog", html.at_css("#symbol")["data-lc-emoji-picker-catalog-url-value"]
      assert_equal "change->autosave#save", html.at_css("#symbol")["data-action"]
    end

    test "emoji pickers take the host's picker, trigger and popover classes" do
      form = ActionView::Helpers::FormBuilder.new(:project, nil, view, {})
      html = fragment(view.lc_emoji_picker(form: form, field: :emoji, label: "Choose a symbol", catalog_url: "/emoji-catalog", id: "symbol",
        picker_class: "inline-flex", trigger_class: "size-11", popover_class: "host-surface"))
      assert_includes html.at_css("#symbol")["class"].split, "inline-flex"
      assert_includes html.at_css(".lc-emoji-picker__trigger")["class"].split, "size-11"
      assert_includes html.at_css(".lc-emoji-picker__popover")["class"].split, "host-surface"
    end

    test "a large emoji picker widens its desktop popover" do
      form = ActionView::Helpers::FormBuilder.new(:project, nil, view, {})
      wide = fragment(view.lc_emoji_picker(form: form, field: :emoji, label: "Choose a symbol", catalog_url: "/emoji-catalog", id: "symbol", popover_size: :lg))
      assert_includes wide.at_css("#symbol")["class"].split, "[--lc-emoji-picker-popover-width:28rem]"
      assert_raises(ArgumentError) { view.lc_emoji_picker(form: form, field: :emoji, label: "Symbol", catalog_url: "/c", popover_size: :xl) }
    end

    test "an independently included helper translates its categories" do
      helper = Class.new { include EmojiPickerHelper }.new
      I18n.with_locale(:ja) do
        assert_equal "表情と感情", helper.lc_emoji_picker_groups.first.fetch(:name)
      end
    end
  end
end
