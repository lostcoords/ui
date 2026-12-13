require_relative "dialog_helper"

module Lostcoords::Ui
  module HotkeysDialog
    extend Component
    # Its id, always: a button of yours opens it with data-lc-dialog-open="lc-hotkeys".
    ID = "lc-hotkeys"
  end

  module HotkeysHelper
    # The dialog ? opens, listing every keyboard shortcut a person can use on the page. Render it
    # once in the layout; its id is always lc-hotkeys, so a help button of yours opens it with
    # data-lc-dialog-open="lc-hotkeys", as any dialog opens, and the list fills as it opens. A
    # link or button takes a shortcut with data-lc-hotkey: "g d" (a sequence), "Mod+k" (⌘ on Apple
    # platforms, Ctrl elsewhere) or "1"; importing lostcoords/ui presses it. data-lc-hotkey-group,
    # on it or around it, names its group in the dialog.
    def lc_hotkeys_dialog(**options)
      HotkeysDialog.parse(options) => [ { title: }, attributes ]
      defaults = { data: { lc_hotkeys_then: lc_t("lostcoords.ui.hotkeys.then"), lc_hotkeys_or: lc_t("lostcoords.ui.hotkeys.or") } }
      lc_dialog(id: HotkeysDialog::ID, title: title, trigger: false, **lc_attributes(defaults, attributes)) do
        tag.div(data: { slot: "hotkeys-dialog-groups" })
      end
    end
  end
end
