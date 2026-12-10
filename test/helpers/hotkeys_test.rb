require "test_helper"

module Lostcoords::Ui
  class HotkeysTest < HelperTest
    test "the hotkeys dialog is a closed dialog with one id, which the script fills as it opens" do
      html = fragment(view.lc_hotkeys_dialog)
      host = html.at_css("[data-controller=lc-dialog]")
      dialog = host.at_css("dialog#lc-hotkeys")

      assert dialog, "the dialog sits in an lc-dialog host, whose controller runs its close button"
      assert_equal "dialog", dialog["data-lc-dialog-target"]
      assert_nil dialog["open"]
      assert_equal "Keyboard shortcuts", dialog.at_css("#lc-hotkeys-title").text
      assert_equal "lc-hotkeys-title", dialog["aria-labelledby"]
      assert_equal "lc-dialog#close", dialog.at_css("[data-slot=dialog-dismiss]")["data-action"]
      assert_equal [ "then", "or" ], [ dialog["data-lc-hotkeys-then"], dialog["data-lc-hotkeys-or"] ]
      assert dialog.at_css("[data-slot=dialog-body] > [data-slot=hotkeys-groups]:empty")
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
