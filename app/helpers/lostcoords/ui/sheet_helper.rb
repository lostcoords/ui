require_relative "dialog_helper"

module Lostcoords::Ui
  module Sheet
    extend Component
    component classes: %w[lc-sheet lc-sheet--end lc-sheet--start lc-sheet-close], slots: %w[sheet sheet-close sheet-footer sheet-grabber sheet-header],
      variables: %w[--lc-sheet-bg --lc-duration-sheet --lc-duration-sheet-exit --lc-sheet-padding-block-end --lc-sheet-radius],
      attributes: %w[data-lc-sheet-no-drag], controllers: %w[lc-sheet]
    event "lc-sheet:before-close", "The sheet is about to close; cancel it to keep it open", detail: { value: "What closed it, such as the button's value" }, cancelable: true
    event "lc-sheet:exit", "The sheet has finished leaving", bubbles: false
    element :dialog
    option :detents, "Where a phone sheet rests: fit is its content's height, large fills the screen, %i[medium large] rests at half and drags, or steps with its grabber, to all of it",
      [ :fit, :large, %i[medium large] ]
    option :size, "Draws the dialog's frame at lc_dialog's width from sm up; without it the frame is yours", Dialog.values(:size), default: nil
    flag :open, "Opens it as it arrives: a sheet in a Turbo frame's response or a stream opens by itself, and once closed leaves a frame it is all the contents of"
    option :edge, "A drawer at every width: full height against the screen's start or end edge, sliding in from it, at lc_dialog's width (sm by default). It has no detents", %i[start end], default: nil
    option :page_url, "With open:, the address the page takes as the sheet arrives on a visit of its own: the page behind it, so a reload or a save's refresh shows that page. Loaded into a frame by a link, it leaves the address alone", default: nil
    flag :keep_in_frame, "With open:, closing leaves it where it arrived, frame and all, for its trigger to open again"
    removed :side, "use edge: :start or edge: :end", "0.24.0"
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
    # start. Any element with data-lc-dialog-open="<id>" opens it, as openDialog from
    # lostcoords/ui/helpers/dialog does, and data-lc-dialog-close on an element in it closes it.
    def lc_sheet(**options, &block)
      Sheet.parse(options) => [ options, attributes ]
      lc_sheet_dialog(**options, attributes:, &block)
    end

    private
      # controller: false leaves the sheet's controller off for the caller to attach, as the
      # confirm dialog does when it first asks.
      def lc_sheet_dialog(detents:, size:, open:, edge:, page_url:, keep_in_frame:, attributes:, controller: true, &block)
        detents = Array(detents).join(" ")
        attributes = lc_normalize_attributes(attributes)
        raise ArgumentError, "a sheet needs a name: aria: { label: } or aria: { labelledby: }" if attributes.dig(:aria, :label).blank? && attributes.dig(:aria, :labelledby).blank?
        raise ArgumentError, "a drawer has no detents; drop detents:" if edge && detents != "fit"
        raise ArgumentError, "page_url: and keep_in_frame: are for a sheet that arrives open:" if !open && (page_url || keep_in_frame)

        size ||= :sm if edge
        classes = [ "lc-sheet", ("lc-sheet--#{edge}" if edge), (lc_class("lc-dialog", size) if size) ]
        content = capture(Parts::Sheet.new(self), &block) if block
        data = { slot: "sheet", controller: ("lc-sheet" if controller), lc_sheet_detents_value: detents, lc_sheet_open_value: (true if open),
          lc_sheet_page_url_value: page_url, lc_sheet_keep_in_frame_value: (true if keep_in_frame) }
        defaults = { class: classes, data: data.compact }
        tag.dialog(safe_join([ (lc_sheet_grabber if detents == "medium large"), content ].compact), **lc_attributes(defaults, attributes))
      end

      # Dragging is not the only way between two detents: the grabber is a button that steps.
      def lc_sheet_grabber
        labels = { expand: lc_t("lostcoords.ui.sheet.expand"), collapse: lc_t("lostcoords.ui.sheet.collapse") }
        tag.button(type: "button", aria: { label: labels[:expand], expanded: false },
          data: { slot: "sheet-grabber", lc_sheet_target: "grabber", action: "lc-sheet#toggleDetent", expand_label: labels[:expand], collapse_label: labels[:collapse] })
      end
  end
end
