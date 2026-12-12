require "test_helper"

module Lostcoords::Ui
  class HotkeysTest < HelperTest
    test "the hotkeys dialog is a closed dialog with one id, which the script fills as it opens" do
      html = fragment(view.lc_hotkeys_dialog)
      dialog = html.element_children.sole
      assert_equal "lc-hotkeys", dialog["id"]

      assert dialog, "the dialog alone, which ? and data-lc-dialog-open=\"lc-hotkeys\" open"
      assert_nil dialog["open"]
      assert_equal "Keyboard shortcuts", dialog.at_css("#lc-hotkeys-title").text
      assert_equal "lc-hotkeys-title", dialog["aria-labelledby"]
      assert_equal "", dialog.at_css("[data-slot=dialog-dismiss]")["data-lc-dialog-close"]
      assert_equal [ "then", "or" ], [ dialog["data-lc-hotkeys-then"], dialog["data-lc-hotkeys-or"] ]
      assert dialog.at_css("[data-slot=dialog-body] > [data-slot=hotkeys-dialog-groups]:empty")
    end

    test "the hotkeys dialog speaks the page's language and takes a title of its own" do
      dialog = I18n.with_locale(:ja) { fragment(view.lc_hotkeys_dialog).at_css("dialog") }
      assert_equal [ "キーボードショートカット", "続けて" ], [ dialog.at_css("h2").text, dialog["data-lc-hotkeys-then"] ]

      dialog = fragment(view.lc_hotkeys_dialog(title: "Shortcuts", class: "custom")).at_css("dialog")
      assert_equal "Shortcuts", dialog.at_css("h2").text
      assert_includes dialog["class"].split, "custom"
    end
  end
end
