require "test_helper"

module Lostcoords::Ui
  class SheetTest < HelperTest
    test "detents given as strings, as a case or a JSON body gives them, are the symbols" do
      sheet = fragment(view.lc_sheet(detents: %w[medium large], aria: { label: "Filters" }) { "Body" }).at_css("dialog")

      assert_equal "medium large", sheet["data-lc-sheet-detents"]
    end

    test "a sheet is a named modal dialog with the sheet controller and its detents" do
      sheet = fragment(view.lc_sheet(id: "filters", detents: :large, class: "sm:w-80", aria: { label: "Filters" }, data: { controller: "picker", action: "close->filters#reset" }) { "Body" }).at_css("dialog#filters")

      assert_equal %w[lc-sheet sm:w-80], sheet["class"].split
      assert_equal [ "sheet", "lc-sheet picker", "large", "close->filters#reset", "Filters" ],
        [ sheet["data-slot"], sheet["data-controller"], sheet["data-lc-sheet-detents"], sheet["data-action"], sheet["aria-label"] ]
      assert_equal "Body", sheet.text
      assert_equal "fit", fragment(view.lc_sheet(aria: { labelledby: "title" }) { "" }).at_css("dialog")["data-lc-sheet-detents"]
    end

    test "size: draws the dialog's frame at that width" do
      framed = fragment(view.lc_sheet(size: :lg, class: "[--lc-dialog-width:42rem]", aria: { label: "New expense" }) { "Body" }).at_css("dialog")
      assert_equal %w[lc-sheet lc-dialog lc-dialog--lg [--lc-dialog-width:42rem]], framed["class"].split
      assert_raises(ArgumentError) { view.lc_sheet(size: :huge, aria: { label: "x" }) }
    end

    test "two detents render a grabber button that steps between them" do
      sheet = fragment(view.lc_sheet(detents: %i[medium large], aria: { label: "Notes" }) { "Body" }).at_css("dialog")
      grabber = sheet.at_css("> button[data-slot=sheet-grabber]")

      assert_equal "medium large", sheet["data-lc-sheet-detents"]
      assert_equal %w[button Expand false Expand Collapse],
        [ grabber["type"], grabber["aria-label"], grabber["aria-expanded"], grabber["data-expand-label"], grabber["data-collapse-label"] ]
      assert_nil grabber["data-action"], "the controller hears the grabber by its slot"
      assert_nil fragment(view.lc_sheet(detents: :large, aria: { label: "Notes" }) { "" }).at_css("[data-slot=sheet-grabber]")
      assert_equal "広げる", I18n.with_locale(:ja) { fragment(view.lc_sheet(detents: %i[medium large], aria: { label: "x" })).at_css("[data-slot=sheet-grabber]")["aria-label"] }
    end

    test "a sheet's header and footer are parts, and its close part is a labelled icon button that closes it" do
      html = render("<%= lc_sheet aria: { label: 'Edit' } do |sheet| %><%= sheet.header class: 'px-4' do %><%= sheet.close 'Close', data: { action: 'form#cancel' } %><% end %>Body<%= sheet.footer do %>Save<% end %><% end %>")
      close = html.at_css("header[data-slot=sheet-header] > button")

      assert_equal "px-4", html.at_css("[data-slot=sheet-header]")["class"]
      assert_equal [ "Close", "button", "form#cancel", "sheet-close", "" ], [ close["aria-label"], close["type"], close["data-action"], close["data-slot"], close["data-lc-dialog-close"] ]
      assert_equal "Save", html.at_css("footer[data-slot=sheet-footer]").text
    end

    test "sheets need a name and known detents, and the removed options say what replaced them" do
      assert_match(/a sheet needs a name/, assert_raises(ArgumentError) { view.lc_sheet { "Body" } }.message)
      assert_raises(ArgumentError) { view.lc_sheet(detents: :huge, aria: { label: "x" }) }
      assert_raises(ArgumentError) { view.lc_sheet(detents: %i[large medium], aria: { label: "x" }) }
      assert_match(/lc_sheet has no anchored: option/, assert_raises(ArgumentError) { view.lc_sheet(anchored: true, aria: { label: "x" }) }.message)
      assert_match(/side: was removed in 0\.24\.0; use edge:/, assert_raises(ArgumentError) { view.lc_sheet(side: :start, aria: { label: "x" }) }.message)
    end

    test "edge: makes a sheet a drawer against that edge, sm wide unless size: says" do
      assert_equal %w[lc-sheet lc-sheet--end lc-dialog lc-dialog--sm], fragment(view.lc_sheet(edge: :end, aria: { label: "Filters" })).at_css("dialog")["class"].split
      assert_match(/a drawer has no detents/, assert_raises(ArgumentError) { view.lc_sheet(edge: :start, detents: :large, aria: { label: "x" }) }.message)
    end

    test "open: opens a sheet or dialog as it arrives, and its close buttons close it from inside" do
      sheet = fragment(view.lc_sheet(open: true, aria: { label: "Filters" }) { "Body" }).at_css("dialog")
      assert_equal "true", sheet["data-lc-sheet-open"]
      assert_nil sheet["open"], "it opens as a modal, which the open attribute is not"
      assert_nil fragment(view.lc_sheet(aria: { label: "Filters" }) { "Body" }).at_css("dialog")["data-lc-sheet-open"]

      html = render('<%= lc_dialog id: "settings", title: "Settings", trigger: false, open: true do |dialog| %><%= dialog.close %><% end %>')
      assert_equal "true", html.at_css("dialog#settings")["data-lc-sheet-open"]
      closes = html.css("[data-slot=dialog-dismiss], [data-slot=dialog-close]")
      assert_equal [ [ "", nil ] ] * 2, closes.map { [ it["data-lc-dialog-close"], it["data-action"] ] }
      assert_equal "", render('<%= lc_dialog id: "s", title: "S", label: "Open" %>').at_css("[data-slot=dialog-dismiss]")["data-lc-dialog-close"]
    end
  end
end
