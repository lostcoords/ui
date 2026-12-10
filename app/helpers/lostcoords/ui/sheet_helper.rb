require_relative "dialog_helper"

module Lostcoords::Ui
  module Sheet
    extend Component
    component classes: %w[lc-sheet lc-sheet-close], slots: %w[sheet sheet-close sheet-footer sheet-grabber sheet-header],
      variables: %w[--lc-sheet-bg --lc-sheet-duration --lc-sheet-exit-duration --lc-sheet-radius --lc-snap-sheet-*],
      attributes: %w[data-lc-sheet-no-drag], controllers: %w[lc-sheet lc-snap-sheet], events: %w[lc-sheet:beforeclose lc-sheet:exit lc-snap-sheet:snap]
    option :detents, "Where a phone sheet rests: fit is its content's height, large fills the screen, %i[medium large] rests at half and drags, or steps with its grabber, to all of it",
      [ :fit, :large, %i[medium large] ]
    option :size, "Draws the dialog's frame at lc_dialog's width from sm up; without it the frame is yours", Dialog.values(:size), default: nil
    flag :open, "Opens it as it arrives: a sheet in a Turbo frame's response or a stream opens by itself, and once closed leaves the frame"
    removed :anchored, "use lc_picker_panel", "0.18.0"
    removed :surface, "a sheet has one surface", "0.18.0"
    pattern "dialog-modal", "Dialog (modal)"
    key "Escape", "Closes it"
    aria "<dialog>", "A modal dialog, named by aria: { label: } or { labelledby: }"
    aria "aria-expanded", "On the grabber of a sheet with two heights: true at the larger one"
  end

  module SheetHelper
    # A modal <dialog> whose content is yours, header and all: on phones a sheet on the bottom edge
    # that a swipe down dismisses, from sm up a dialog. lc_dialog builds on it and adds the title,
    # the close button and the trigger; use it for a dialog that draws its own header. It needs a
    # name: aria: { label: } or aria: { labelledby: }. It yields a builder: sheet.header and
    # sheet.footer stay pinned while the content scrolls, and sheet.close is the ✕ at the header's
    # start. Open it with openDialog from lostcoords/ui/helpers/dialog, or from an lc-dialog host.
    def lc_sheet(**options, &block)
      Sheet.parse(options) => [ { detents:, size:, open: }, attributes ]
      detents = Array(detents).join(" ")
      attributes = lc_normalize_attributes(attributes)
      raise ArgumentError, "a sheet needs a name: aria: { label: } or aria: { labelledby: }" if attributes.dig(:aria, :label).blank? && attributes.dig(:aria, :labelledby).blank?

      classes = [ "lc-sheet", (lc_class("lc-dialog", size) if size) ]
      content = capture(Parts::Sheet.new(self), &block) if block
      defaults = { class: classes, data: { slot: "sheet", controller: "lc-sheet", lc_sheet_detents_value: detents, lc_sheet_open_value: (true if open) } }
      tag.dialog(safe_join([ (lc_sheet_grabber if detents == "medium large"), content ].compact), **lc_attributes(defaults, attributes))
    end

    private
      # Dragging is not the only way between two detents: the grabber is a button that steps.
      def lc_sheet_grabber
        labels = { expand: lc_t("lostcoords.ui.sheet.expand"), collapse: lc_t("lostcoords.ui.sheet.collapse") }
        tag.button(type: "button", aria: { label: labels[:expand], expanded: false },
          data: { slot: "sheet-grabber", lc_sheet_target: "grabber", action: "lc-sheet#toggleDetent", expand_label: labels[:expand], collapse_label: labels[:collapse] })
      end
  end
end
