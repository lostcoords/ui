require_relative "panel_helper"

module Lostcoords::Ui
  module Dialog
    extend Component
    component classes: %w[lc-dialog lc-dialog--anchored lc-dialog--context lc-dialog--lg lc-dialog--md lc-dialog--sm lc-dialog--xl],
      slots: %w[dialog dialog-body dialog-close dialog-content dialog-description dialog-dismiss dialog-footer dialog-header dialog-title dialog-trigger],
      variables: %w[--lc-dialog-body-padding --lc-dialog-origin --lc-dialog-title-font --lc-dialog-title-size --lc-dialog-width],
      attributes: %w[data-lc-dialog data-lc-dialog-close data-lc-dialog-context data-lc-dialog-open data-lc-dialog-src]
    event "lc-dialog:close", "The dialog has closed"
    event "lc-dialog:open", "The dialog has opened"
    element :dialog
    argument :label, "The button's text; \"Cancel\" by default", only: :close
    argument :attributes, "lc_button's options; the variant is secondary unless given", only: :close
    option :id, "The dialog's id", required: true
    option :title, "The heading that names it", required: true
    option :description, "A line under the title that describes it"
    option :label, "Names the trigger; needed unless trigger: false or a trigger part renders your own"
    option :trigger, "button (the label), icon (an icon button named by the label), rendered HTML for the icon button's content, or false for the dialog alone. " \
      "Any element with data-lc-dialog-open=\"<id>\" opens it too, and openDialog does", [ :button, :icon, false, ActiveSupport::SafeBuffer ]
    option :trigger_variant, Panel::TRIGGER_VARIANT_DOC, Button.values(:variant), default: nil
    option :trigger_size, "The trigger's size", Button.values(:size), default: :md
    option :icon, "The trigger's Heroicon: the icon trigger's glyph, or beside the button trigger's label"
    option :variant, "context is compact, over a light scrim, and opens beside the control that opened it, as a menu's follow-up does", %i[modal context]
    flag :anchored, "Opens a dialog of any size beside the control that opened it from sm up, over a clear backdrop, as a picker panel does"
    option :size, "Its width from sm up; below sm every dialog is a sheet as wide as the screen. A modal is md by default", %i[sm md lg xl], default: nil
    option :detents, "As on lc_sheet", [ :fit, :large, %i[medium large] ]
    flag :open, "Opens it as it arrives: a dialog in a Turbo frame's response or a stream opens by itself, and once closed leaves a frame it is all the contents of (lc_modal_frame). Pair it with trigger: false"
    option :edge, "A drawer at every width, against the screen's start or end edge: a menu or a filter panel. sm wide unless size: says", %i[start end], default: nil
    option :page_url, "With open:, the address the page takes on a visit of its own, as on lc_sheet", default: nil
    flag :keep_in_frame, "With open:, closing leaves it where it arrived, as on lc_sheet"
    option :close_label, "Names the ✕", default: nil
    option :side, "The edge of the control that opened a context or anchored dialog that it opens from, as on lc_popover: bottom opens it below, top above, and it flips where there is no room. Without side: and align: it grows upward from the control's bottom end corner", %i[bottom top], default: nil
    option :align, "How a context or anchored dialog lines up along that edge, as on lc_popover; start and end follow the writing direction", %i[end start center], default: nil
    option :title_align, "center puts the title and description in the middle of the header from sm up, the ✕ kept in the corner; phones centre them already", %i[start center], default: :start
    option :trigger_attributes, "Attributes for the default trigger", default: {}
    removed :kind, "use variant:", "0.24.0"
    removed :close_action, "its close buttons carry data-lc-dialog-close, which asks the dialog to close as Escape does; " \
      "to decide what a close does, pass close: to openDialog or registerDialog", "0.24.0"
    removed :wrapper_attributes, "the trigger and the dialog render side by side, with no host around them", "0.24.0"
    CONFIRM_ID = "lc-confirm"
    pattern "dialog-modal", "Dialog (modal)"
    key "Escape", "Closes it and puts focus back on what opened it"
    aria "<dialog>", "Opened with showModal(), so the page behind it is inert; named by its title and described by description:"
    aria "aria-haspopup", "dialog, on its trigger, with aria-controls naming it"
  end

  module ConfirmDialog
    extend Component
    component slots: %w[confirm-dialog confirm-dialog-accept confirm-dialog-actions confirm-dialog-cancel confirm-dialog-content confirm-dialog-description confirm-dialog-dismiss confirm-dialog-header confirm-dialog-message confirm-dialog-phrase confirm-dialog-phrase-label], ids: %w[lc-confirm]
    element :dialog
    pattern "alertdialog", "Alert dialog"
    key "Escape", "Cancels"
    aria "role=alertdialog", "The dialog, named by its title and described by its message"
  end

  module ModalFrame
    extend Component
    component attributes: %w[data-lc-modal-frame]
    element :"turbo-frame"
    option :id, "The frame's id, which links name in data-turbo-frame", default: "modal"
    aria "role=dialog", "What it holds: an lc_dialog with open:, named by its title. The frame adds no role of its own"
    aria "aria-busy", "true on the frame, set by Turbo, while a link's page loads into it"
  end

  module DialogHelper
    # A modal dialog with a title, a close button and the button that opens it. On phones it is a
    # sheet. A block yields a builder: dialog.trigger { |attrs| … } renders your own element as the
    # trigger, dialog.footer the row of actions and dialog.close a button that closes. Any element
    # with data-lc-dialog-open="<id>" opens it too, from wherever it is on the page, with
    # trigger: false or without; data-lc-dialog-close on an element in it closes it. A Turbo frame
    # in it with data-lc-dialog-src="<url>" loads that address each time it opens that way.
    def lc_dialog(**options, &block)
      Dialog.parse(options) => [ { id:, title:, description:, label:, trigger:, trigger_variant:, trigger_size:, icon:, variant:, anchored:, size:, detents:, open:,
        edge:, page_url:, keep_in_frame:, close_label:, title_align:, side:, align:, trigger_attributes: }, attributes ]
      lc_label!(id, :id)
      lc_label!(title, :title)
      raise ArgumentError, "a context dialog is anchored already; drop anchored:" if anchored && variant == :context
      raise ArgumentError, "side: and align: place a context or anchored dialog" if (side || align) && !(variant == :context || anchored)
      raise ArgumentError, "a drawer is a modal dialog; drop variant: :context and anchored:" if edge && (anchored || variant == :context)
      size ||= (edge ? :sm : :md) if variant == :modal
      parts = Parts::Dialog.new(self, id)
      content = capture(parts, &block) if block
      raise ArgumentError, "dialog.trigger can't be used with trigger: false" if trigger == false && parts.rendered_trigger
      raise ArgumentError, "trigger: false renders no trigger; drop trigger_attributes:" if trigger == false && trigger_attributes.present?
      raise ArgumentError, "trigger: :icon needs an icon:" if trigger == :icon && icon.blank?

      header = tag.header(data: { slot: "dialog-header", align: ("center" if title_align == :center) }) do
        safe_join([
          tag.div(safe_join([
            tag.h2(title, id: "#{id}-title", class: "lc-heading lc-heading--subheading", data: { slot: "dialog-title" }),
            (tag.p(description, id: "#{id}-description", class: "lc-text lc-text--small lc-text--muted", data: { slot: "dialog-description" }) if description.present?)
          ].compact)),
          Parts::Sheet.new(self).close(close_label || lc_t("lostcoords.ui.dialog.close", title: title), size: :sm, data: { slot: "dialog-dismiss" })
        ])
      end
      placed = variant == :context || anchored
      look = ("lc-dialog lc-dialog--context" if variant == :context) || ("lc-dialog lc-dialog--anchored" if anchored)
      defaults = { class: look, aria: { describedby: ("#{id}-description" if description.present?) }, data: { slot: "dialog", lc_dialog_context: ("" if placed), side: side, align: align }.compact }.compact
      required = { id: id, aria: { labelledby: "#{id}-title" } }
      dialog = lc_sheet(detents: detents, size: size, open: open, edge: edge, page_url: page_url, keep_in_frame: keep_in_frame, **lc_attributes(defaults, attributes, required)) do
        tag.div(safe_join([ header, tag.div(content, data: { slot: "dialog-body" }) ]), data: { slot: "dialog-content" })
      end
      return dialog if trigger == false

      opener = parts.rendered_trigger || begin
        lc_label!(label, :label)
        lc_panel_trigger(label, trigger, icon, trigger_variant, trigger_size, button_icon: icon).call(lc_attributes(lc_attributes({ data: { slot: "dialog-trigger" } }, trigger_attributes), {}, parts.wiring))
      end
      safe_join([ opener, dialog ])
    end

    # The layout's Turbo frame for dialogs that load over whatever page is showing: a link with
    # data-turbo-frame="modal" fills it with a page whose frame holds an lc_dialog open: true, which
    # opens as it arrives and, closed, leaves the frame empty again. A link into it starts loading as
    # it is pressed, not when the press ends, and isn't prefetched on hover. Render it once, near the
    # end of the body; a block fills it on a visit of the dialog's own page.
    def lc_modal_frame(**options, &block)
      ModalFrame.parse(options) => [ { id: }, attributes ]
      lc_label!(id, :id)
      tag.turbo_frame(block && capture(&block), **lc_attributes({}, attributes, { id: id, data: { lc_modal_frame: "" } }))
    end

    # The dialog Turbo's confirm opens. Render it once in the layout and set
    # Turbo.config.forms.confirm to `confirm` from lostcoords/ui/helpers/confirm (importing
    # lostcoords/ui does it). The cross on phones and Cancel both cancel. It renders without its
    # sheet controller, which the first confirm attaches, so a page that asks nothing loads none of
    # the sheet's code.
    def lc_confirm_dialog(**options)
      ConfirmDialog.parse(options) => [ _, attributes ]
      id = Dialog::CONFIRM_ID
      defaults = { class: "lc-dialog lc-dialog--context", data: { slot: "confirm-dialog", turbo_permanent: true } }
      required = { id: id, role: "alertdialog", tabindex: -1, aria: { labelledby: "#{id}-message", describedby: "#{id}-description" } }
      lc_sheet_dialog(detents: :fit, size: nil, open: false, edge: nil, page_url: nil, keep_in_frame: false, controller: false,
        attributes: lc_attributes(defaults, attributes, required)) do |sheet|
        tag.form(method: "dialog", data: { slot: "confirm-dialog-content" }) do
          safe_join([
            tag.div(data: { slot: "confirm-dialog-header" }) do
              tag.p(id: "#{id}-message", class: "lc-heading lc-heading--subheading", data: { slot: "confirm-dialog-message" }) +
                tag.p(id: "#{id}-description", class: "lc-text lc-text--small lc-text--muted", hidden: true, data: { slot: "confirm-dialog-description" })
            end,
            # Type-to-confirm: shown, with the accept button held until it matches, by data-turbo-confirm-phrase.
            tag.div(hidden: true, data: { slot: "confirm-dialog-phrase" }) do
              tag.label(lc_t("lostcoords.ui.confirm.phrase", phrase: "{phrase}"), for: "#{id}-phrase", class: "lc-text lc-text--small", data: { slot: "confirm-dialog-phrase-label" }) +
                lc_input(id: "#{id}-phrase", autocomplete: "off", autocapitalize: "none", spellcheck: false)
            end,
            # A submit of the form, as Cancel is, which answers the confirm without helpers/dialog_openers.
            sheet.close(lc_t("lostcoords.ui.confirm.close"), size: :sm, type: "submit", value: "cancel", data: { slot: "confirm-dialog-dismiss", lc_dialog_close: nil }),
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
