require "test_helper"

module Lostcoords::Ui
  class KbdTest < HelperTest
    test "a combination is one kbd with a keycap per key" do
      kbd = fragment(view.lc_kbd("shift+k")).at_css("kbd.lc-kbd[data-slot=kbd]")
      assert_equal 2, kbd.css("> kbd[data-slot=kbd-key]").size
      assert_equal "K", kbd.css("> kbd").last.text
    end

    test "a modifier carries its name elsewhere and its symbol on Apple platforms" do
      key = fragment(view.lc_kbd("mod+k")).at_css("[data-slot=kbd-key]")
      assert_equal "Ctrl", key.at_css("[data-slot=kbd-other]").text
      apple = key.at_css("[data-slot=kbd-apple]")
      assert_equal "⌘", apple.at_css("[aria-hidden=true]").text
      assert_equal "Command", apple.at_css(".lc-sr-only").text
    end

    test "named keys, arrows and single characters read as people write them" do
      keys = ->(combo) { fragment(view.lc_kbd(combo)).css("[data-slot=kbd-key]").map { |key| key.at_css("[aria-hidden]")&.text || key.text } }
      assert_equal %w[Esc], keys.("esc")
      assert_equal %w[↑], keys.("up")
      assert_equal "Up arrow", fragment(view.lc_kbd("up")).at_css(".lc-sr-only").text
      assert_equal "+", fragment(view.lc_kbd("ctrl++")).css("[data-slot=kbd-key]").last.text
      assert_equal %w[F5], keys.("F5")
    end

    test "a key reads in the page's language" do
      I18n.with_locale(:ja) { assert_equal "コマンド", fragment(view.lc_kbd("mod+k")).at_css(".lc-sr-only").text }
    end

    test "keys must not be blank" do
      assert_raises(ArgumentError) { view.lc_kbd("") }
    end
  end
end
