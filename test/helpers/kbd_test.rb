require "test_helper"

module Lostcoords::Ui
  class KbdTest < HelperTest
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
  end
end
