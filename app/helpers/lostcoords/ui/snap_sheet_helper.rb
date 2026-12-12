module Lostcoords::Ui
  module SnapSheet
    extend Component
    component classes: %w[lc-snap-sheet lc-snap-sheet--until-lg lc-snap-sheet--until-md lc-snap-sheet--until-sm lc-snap-sheet-body], variants: %w[lc-as-sheet],
      slots: %w[snap-sheet snap-sheet-body snap-sheet-handle], variables: %w[--lc-snap-sheet-*], controllers: %w[lc-snap-sheet],
      actions: %w[lc-snap-sheet#settle]
    event "lc-snap-sheet:settle", "Asks the sheet to move to a rest (settleSheet sends it)", detail: { snap: "The rest to move to", from: "The rests it moves from, or undefined" }, bubbles: false
    event "lc-snap-sheet:snap", "The sheet came to rest", detail: { snap: "The rest it settled at" }
    element :div
    option :until, "The breakpoint from which it is a plain element in your own frame, or false for a sheet at every width", [ :sm, :md, :lg, false ]
    option :rests, "The heights it rests at, lowest first: the handle steps through them and a drag lands on the nearest", [ %i[peek half full], %i[peek full], %i[half full] ]
    option :snap, "The rest it shows as the page loads; the lowest by default", %i[peek half full], default: nil
    option :handle_attributes, "Attributes for the handle; aria: { label: } names it", default: {}
    argument :attributes, "Attributes for the body", only: :body
    key %w[Enter Space], "On the handle, steps up through the rests and back to the lowest"
    key %w[ArrowUp ArrowDown], "On the handle, moves to the next rest up or down, and stops at the ends"
    key %w[Home End], "On the handle, moves to the lowest or the highest rest"
    aria "<button>", "The handle, named by handle_attributes: { aria: { label: } }"
    aria "aria-expanded", "On the handle: false at the lowest rest, true at any higher one. A change the visitor makes, by drag or keys, is announced as \"Sheet at half height\" in the page's language"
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
      defaults = { class: classes, data: { slot: "snap-sheet", controller: "lc-snap-sheet", snap: snap || rests.first, action: "focusin->lc-snap-sheet#reveal",
        lc_snap_sheet_rests_value: (rests.join(" ") unless rests == SnapSheet.values(:rests).first) } }
      tag.div(**lc_attributes(defaults, attributes)) do
        safe_join([ lc_snap_sheet_handle(handle_attributes, expanded: (snap || rests.first) != rests.first), capture(Parts::SnapSheet.new(self), &block) ])
      end
    end

    private
      def lc_snap_sheet_handle(attributes, expanded:)
        labels = %i[peek half full].to_h { |rest| [ :"label_#{rest}", lc_t("lostcoords.ui.snap_sheet.#{rest}") ] }
        defaults = { type: "button", aria: { label: lc_t("lostcoords.ui.snap_sheet.resize"), expanded: expanded },
          data: { slot: "snap-sheet-handle", lc_snap_sheet_target: "handle", action: "lc-snap-sheet#cycle keydown->lc-snap-sheet#key", **labels } }
        tag.button(**lc_attributes(defaults, attributes))
      end
  end
end
