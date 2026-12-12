module Lostcoords::Ui
  module SnapSheet
    extend Component
  end

  module SnapSheetHelper
    # A sheet on the bottom edge of a phone's screen that stays there and rests at a few heights,
    # such as a list over a map: peek, half and full, named by its data-snap. A drag moves it with
    # the finger and a release lands it on the nearest rest, carrying the finger's speed; its handle
    # steps through the rests from a tap or the keyboard, and a Tab into its body opens it fully.
    # From until: up it is a plain element in your own frame. It yields a builder: sheet.body is
    # the part that scrolls at full, and what comes before it stays above. Set each rest's height
    # with --lc-snap-sheet-peek, -half and -full. lc-snap-sheet:snap reports each rest it moves to,
    # and data-action="…->lc-snap-sheet#settle" with data-lc-snap-sheet-snap-param moves it, as
    # settleSheet(sheet, "half", { from: "peek" }) from lostcoords/ui/helpers/snap_sheet does from a script.
    def lc_snap_sheet(**options, &block)
      SnapSheet.parse(options) => [ { until: breakpoint, rests:, snap:, handle_attributes: }, attributes ]
      raise ArgumentError, "lc_snap_sheet needs a block" unless block
      raise ArgumentError, "Invalid snap: #{snap.inspect}. Expected one of its rests: #{rests.map(&:inspect).join(', ')}" if snap && !rests.include?(snap)

      classes = lc_class("lc-snap-sheet", (:"until-#{breakpoint}" if breakpoint))
      defaults = { class: classes, data: { slot: "snap-sheet", controller: "lc-snap-sheet", snap: snap || rests.first,
        lc_snap_sheet_rests: (rests.join(" ") unless rests == SnapSheet.values(:rests).first) } }
      tag.div(**lc_attributes(defaults, attributes)) do
        safe_join([ lc_snap_sheet_handle(handle_attributes, expanded: (snap || rests.first) != rests.first), capture(Parts::SnapSheet.new(self), &block) ])
      end
    end

    private
      def lc_snap_sheet_handle(attributes, expanded:)
        labels = %i[peek half full].to_h { |rest| [ :"label_#{rest}", lc_t("lostcoords.ui.snap_sheet.#{rest}") ] }
        defaults = { type: "button", aria: { label: lc_t("lostcoords.ui.snap_sheet.resize"), expanded: expanded },
          data: { slot: "snap-sheet-handle", **labels } }
        tag.button(**lc_attributes(defaults, attributes))
      end
  end
end
