module Lostcoords::Ui
  module Dialog
    # A context dialog is compact and opens beside the control that opened it, as a menu's follow-up does.
    KINDS = %i[modal context].freeze
    # Widths from sm up. Below sm every dialog is a sheet as wide as the screen.
    SIZES = %i[sm md lg xl].freeze
    CONFIRM_ID = "lc-confirm"
  end

  module DialogHelper
    # A modal dialog with a title, a close button and the button that opens it. On phones it is a
    # sheet. label: names the trigger: trigger: :button is a button with that text, :icon an icon
    # button (icon:) named by it, and false renders the dialog alone, for a controller of your own
    # to open with openDialog; point close_action at it. A block yields a builder:
    # dialog.trigger { |attrs| … } renders your own element as the trigger, dialog.footer the row
    # of actions and dialog.close a button that closes. size: is :sm, :md, :lg or :xl; a modal
    # defaults to :md and a context dialog keeps its compact width. anchored: true opens a dialog of
    # any size beside the control that opened it from sm up, over a clear backdrop, as a picker panel
    # opens; kind: :context is the compact one over a light scrim. detents: are lc_sheet's. Any
    # element with data-lc-dialog-open="<id>" opens the dialog too, from wherever it is on the page,
    # while the dialog sits in an lc-dialog host (its own wrapper, or yours with trigger: false).
    def lc_dialog(id:, title:, description: nil, label: nil, trigger: :button, trigger_variant: :secondary, trigger_size: :md, icon: nil, kind: :modal, anchored: false, size: nil, detents: :fit,
      close_action: "lc-dialog#close", close_label: nil, trigger_attributes: {}, wrapper_attributes: {}, **attributes, &block)
      lc_label!(id, :id)
      lc_label!(title, :title)
      lc_label!(close_action, :close_action)
      kind = lc_option!(:kind, kind, Dialog::KINDS)
      raise ArgumentError, "Invalid anchored: #{anchored.inspect}. Expected true or false" unless [ true, false ].include?(anchored)
      raise ArgumentError, "a context dialog is anchored already; drop anchored:" if anchored && kind == :context
      size ||= :md if kind == :modal
      parts = Parts::Dialog.new(self, id, close_action)
      content = capture(parts, &block) if block
      raise ArgumentError, "dialog.trigger can't be used with trigger: false" if trigger == false && parts.rendered_trigger
      raise ArgumentError, "trigger: false renders no trigger or wrapper" if trigger == false && (trigger_attributes.present? || wrapper_attributes.present?)
      raise ArgumentError, "trigger: :icon needs an icon:" if trigger == :icon && icon.blank?

      header = tag.header(data: { slot: "dialog-header" }) do
        safe_join([
          tag.div(safe_join([
            tag.h2(title, id: "#{id}-title", class: "lc-heading lc-heading--subheading", data: { slot: "dialog-title" }),
            (tag.p(description, id: "#{id}-description", class: "lc-text lc-text--small lc-text--muted", data: { slot: "dialog-description" }) if description.present?)
          ].compact)),
          Parts::Sheet.new(self).close(close_label || lc_t("lostcoords.ui.dialog.close", title: title), size: :sm, data: { action: close_action, slot: "dialog-dismiss" })
        ])
      end
      placed = kind == :context || anchored
      look = ("lc-dialog lc-dialog--context" if kind == :context) || ("lc-dialog lc-dialog--anchored" if anchored)
      defaults = { class: look, aria: { describedby: ("#{id}-description" if description.present?) }, data: { slot: "dialog", lc_dialog_context: ("" if placed) } }.compact
      required = { id: id, aria: { labelledby: "#{id}-title" } }
      required[:data] = { lc_dialog_target: "dialog" } if trigger
      dialog = lc_sheet(detents: detents, size: size, **lc_attributes(defaults, attributes, required)) do
        tag.div(safe_join([ header, tag.div(content, data: { slot: "dialog-body" }) ]), data: { slot: "dialog-content" })
      end
      return dialog if trigger == false

      wiring = { aria: { haspopup: "dialog", controls: id }, data: { action: "lc-dialog#open" } }
      opener = parts.rendered_trigger || begin
        lc_label!(label, :label)
        lc_panel_trigger(label, trigger, icon, trigger_variant, trigger_size, button_icon: icon).call(lc_attributes(lc_attributes({ data: { slot: "dialog-trigger" } }, trigger_attributes), {}, wiring))
      end
      tag.div(safe_join([ opener, dialog ]), **lc_attributes({ class: "lc-dialog-host" }, wrapper_attributes, { data: { controller: "lc-dialog" } }))
    end

    # The dialog Turbo's confirm opens. Render it once in the layout and set
    # Turbo.config.forms.confirm to `confirm` from lostcoords/ui/helpers/confirm (importing
    # lostcoords/ui does it). The cross on phones and Cancel both cancel.
    def lc_confirm_dialog(**attributes)
      id = Dialog::CONFIRM_ID
      defaults = { class: "lc-dialog lc-dialog--context", data: { slot: "confirm-dialog", turbo_permanent: true } }
      required = { id: id, role: "alertdialog", tabindex: -1, aria: { labelledby: "#{id}-message", describedby: "#{id}-description" } }
      lc_sheet(**lc_attributes(defaults, attributes, required)) do |sheet|
        tag.form(method: "dialog", data: { slot: "confirm-dialog-content" }) do
          safe_join([
            tag.div(data: { slot: "confirm-dialog-header" }) do
              tag.p(id: "#{id}-message", class: "lc-heading lc-heading--subheading", data: { slot: "confirm-dialog-message" }) +
                tag.p(id: "#{id}-description", class: "lc-text lc-text--small lc-text--muted", hidden: true, data: { slot: "confirm-dialog-description" })
            end,
            sheet.close(lc_t("lostcoords.ui.confirm.close"), size: :sm, type: "submit", value: "cancel", data: { slot: "confirm-dialog-dismiss" }),
            tag.div(data: { slot: "confirm-dialog-actions" }) do
              safe_join([
                lc_button(lc_t("lostcoords.ui.confirm.cancel"), variant: :secondary, block: true, type: "submit", value: "cancel", data: { slot: "confirm-dialog-cancel" }),
                lc_button(lc_t("lostcoords.ui.confirm.accept"), block: true, type: "submit", value: "confirm", data: { slot: "confirm-dialog-accept" }),
                lc_button(lc_t("lostcoords.ui.confirm.accept"), tone: :destructive, block: true, type: "submit", value: "confirm", hidden: true, data: { slot: "confirm-dialog-accept" })
              ])
            end
          ])
        end
      end
    end
  end
end
