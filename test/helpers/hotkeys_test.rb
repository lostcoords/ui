require "test_helper"

module Lostcoords::Ui
  class HotkeysTest < HelperTest
    test "the hotkeys dialog speaks the page's language and takes a title of its own" do
      dialog = I18n.with_locale(:ja) { fragment(view.lc_hotkeys_dialog).at_css("dialog") }
      assert_equal [ "キーボードショートカット", "続けて" ], [ dialog.at_css("h2").text, dialog["data-lc-hotkeys-then"] ]

      dialog = fragment(view.lc_hotkeys_dialog(title: "Shortcuts", class: "custom")).at_css("dialog")
      assert_equal "Shortcuts", dialog.at_css("h2").text
      assert_includes dialog["class"].split, "custom"
    end
  end
end
