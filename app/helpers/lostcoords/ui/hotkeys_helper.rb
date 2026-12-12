require_relative "dialog_helper"

module Lostcoords::Ui
  module HotkeysDialog
    extend Component
    component slots: %w[hotkeys-combo hotkeys-group hotkeys-group-title hotkeys-groups hotkeys-key hotkeys-keys hotkeys-list hotkeys-name hotkeys-or hotkeys-row],
      attributes: %w[data-lc-hotkey data-lc-hotkey-fields data-lc-hotkey-group data-lc-hotkeys-open data-lc-hotkeys-or data-lc-hotkeys-then], events: %w[lc-hotkey:fire]
    element :dialog
    ID = "lc-hotkeys"
    option :title, "Its heading", default: -> { Support.t("lostcoords.ui.hotkeys.title") }
    key "?", "Opens the list of the shortcuts a person can use now"
    key "Escape", "Closes the list"
    aria "aria-keyshortcuts", "On each element with data-lc-hotkey, its keys as the reader's platform names them; a sequence gets none, since ARIA can't say one"
    aria "<dialog>", "The list, a modal dialog"
  end

  module HotkeysHelper
    # The dialog ? opens, listing every keyboard shortcut a person can use on the page. Render it
    # once in the layout; a help button of yours opens it with data-lc-hotkeys-open. A
    # link or button takes a shortcut with data-lc-hotkey: "g d" (a sequence), "Mod+k" (⌘ on Apple
    # platforms, Ctrl elsewhere) or "1"; importing lostcoords/ui presses it. data-lc-hotkey-group,
    # on it or around it, names its group in the dialog.
    def lc_hotkeys_dialog(**options)
      HotkeysDialog.parse(options) => [ { title: }, attributes ]
      defaults = { data: { lc_hotkeys_then: lc_t("lostcoords.ui.hotkeys.then"), lc_hotkeys_or: lc_t("lostcoords.ui.hotkeys.or") } }
      required = { data: { lc_dialog_target: "dialog" } }
      dialog = lc_dialog(id: HotkeysDialog::ID, title: title, trigger: false, **lc_attributes(defaults, attributes, required)) do
        tag.div(data: { slot: "hotkeys-groups" })
      end
      # The host's controller runs the close button.
      tag.div(dialog, class: "lc-dialog-host", data: { controller: "lc-dialog" })
    end
  end
end
