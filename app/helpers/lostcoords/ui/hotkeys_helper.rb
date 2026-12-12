require_relative "dialog_helper"

module Lostcoords::Ui
  module HotkeysDialog
    extend Component
    component slots: %w[hotkeys-dialog-combo hotkeys-dialog-group hotkeys-dialog-group-title hotkeys-dialog-groups hotkeys-dialog-key hotkeys-dialog-keys hotkeys-dialog-list hotkeys-dialog-name hotkeys-dialog-or hotkeys-dialog-row],
      attributes: %w[data-lc-hotkey data-lc-hotkey-fields data-lc-hotkey-group data-lc-hotkeys-or data-lc-hotkeys-then],
      ids: %w[lc-hotkeys]
    event "lc-hotkey:fire", "A hotkey is about to act; cancel it to do nothing", detail: { hotkey: "The sequence pressed, such as \"g i\"" }, cancelable: true
    element :dialog
    # Its id, always: a button of yours opens it with data-lc-dialog-open="lc-hotkeys".
    ID = "lc-hotkeys"
    option :title, "Its heading", default: -> { Support.t("lostcoords.ui.hotkeys.title") }
    key "?", "Opens the list of the shortcuts a person can use now"
    key "Escape", "Closes the list"
    aria "aria-keyshortcuts", "On each element with data-lc-hotkey, its keys as the reader's platform names them; a sequence gets none, since ARIA can't say one"
    aria "<dialog>", "The list, a modal dialog whose id is always lc-hotkeys, so data-lc-dialog-open=\"lc-hotkeys\" on a button of yours opens it"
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
