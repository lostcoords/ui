module Lostcoords::Ui
  module Sheet
    # Where a phone sheet rests: :fit is its content's height, :large fills the screen, and
    # %i[medium large] rests at half the screen and drags, or steps with its grabber, to all of it.
    DETENTS = [ :fit, :large, %i[medium large] ].freeze
  end

  module SheetHelper
    # A modal <dialog> whose content is yours, header and all: on phones a sheet on the bottom edge
    # that a swipe down dismisses, from sm up a dialog. lc_dialog builds on it and adds the title,
    # the close button and the trigger; use it for a dialog that draws its own header. It needs a
    # name: aria: { label: } or aria: { labelledby: }. size: draws the dialog's frame at that width
    # from sm up; without it the frame is yours. It yields a builder: sheet.header and sheet.footer
    # stay pinned while the content scrolls, and sheet.close is the ✕ at the header's start.
    # Open it with openDialog from lostcoords/ui/helpers/dialog, or from an lc-dialog host.
    def lc_sheet(detents: :fit, size: nil, **attributes, &block)
      detents = lc_sheet_detents(detents)
      size = lc_option!(:size, size, Dialog::SIZES) unless size.nil?
      attributes = lc_normalize_attributes(attributes)
      raise ArgumentError, "a sheet needs a name: aria: { label: } or aria: { labelledby: }" if attributes.dig(:aria, :label).blank? && attributes.dig(:aria, :labelledby).blank?

      classes = [ "lc-sheet", (lc_class("lc-dialog", size) if size) ]
      content = capture(Parts::Sheet.new(self), &block) if block
      defaults = { class: classes, data: { slot: "sheet", controller: "lc-sheet", lc_sheet_detents_value: detents } }
      tag.dialog(safe_join([ (lc_sheet_grabber if detents == "medium large"), content ].compact), **lc_attributes(defaults, attributes))
    end

    private
      def lc_sheet_detents(detents)
        detents = detents.is_a?(Array) ? detents.map(&:to_sym) : detents.to_s.to_sym
        raise ArgumentError, "Invalid detents: #{detents.inspect}. Expected one of: :fit, :large, %i[medium large]" unless Sheet::DETENTS.include?(detents)

        Array(detents).join(" ")
      end

      # Dragging is not the only way between two detents: the grabber is a button that steps.
      def lc_sheet_grabber
        labels = { expand: lc_t("lostcoords.ui.sheet.expand"), collapse: lc_t("lostcoords.ui.sheet.collapse") }
        tag.button(type: "button", aria: { label: labels[:expand], expanded: false },
          data: { slot: "sheet-grabber", lc_sheet_target: "grabber", action: "lc-sheet#toggleDetent", expand_label: labels[:expand], collapse_label: labels[:collapse] })
      end
  end
end
