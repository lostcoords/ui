require "test_helper"

module Lostcoords
  module Ui
    class SnapSheetTest < HelperTest
      test "the sheet and its parts are heard by their slots, with no target or action" do
        sheet = fragment(view.lc_snap_sheet(rests: %i[peek full], snap: :full) { |parts| parts.body { "Cafes" } }).at_css("[data-slot=snap-sheet]")
        handle = sheet.at_css("[data-slot=snap-sheet-handle]")

        assert_equal [ "lc-snap-sheet", "peek full", "full" ], [ sheet["data-controller"], sheet["data-lc-snap-sheet-rests"], sheet["data-snap"] ]
        assert_equal "Cafes", sheet.at_css("[data-slot=snap-sheet-body]").text
        assert_equal %w[true], [ handle["aria-expanded"] ]
        assert_nil sheet["data-action"]
        assert_nil handle["data-action"]
        assert_empty sheet.css("[data-lc-snap-sheet-target]")
      end

      test "the default rests write no attribute" do
        sheet = fragment(view.lc_snap_sheet { "" }).at_css("[data-slot=snap-sheet]")

        assert_not sheet.key?("data-lc-snap-sheet-rests")
      end
    end
  end
end
