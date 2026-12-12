require_relative "dialog_helper"

module Lostcoords::Ui
  module Sheet
    extend Component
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
        data = { slot: "sheet", controller: ("lc-sheet" if controller), lc_sheet_detents: detents, lc_sheet_open: (true if open),
          lc_sheet_page_url: page_url, lc_sheet_keep_in_frame: (true if keep_in_frame) }
        defaults = { class: classes, data: data.compact }
        tag.dialog(safe_join([ (lc_sheet_grabber if detents == "medium large"), content ].compact), **lc_attributes(defaults, attributes))
      end

      # Dragging is not the only way between two detents: the grabber is a button that steps.
      def lc_sheet_grabber
        labels = { expand: lc_t("lostcoords.ui.sheet.expand"), collapse: lc_t("lostcoords.ui.sheet.collapse") }
        tag.button(type: "button", aria: { label: labels[:expand], expanded: false },
          data: { slot: "sheet-grabber", expand_label: labels[:expand], collapse_label: labels[:collapse] })
      end
  end
end
