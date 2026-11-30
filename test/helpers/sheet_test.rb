require "test_helper"

module Lostcoords::Ui
  class SheetTest < HelperTest
    test "a glass sheet takes the menu material and its parts stay pinned" do
      html = view.render(inline: "<%= lc_sheet surface: :glass do |sheet| %><%= sheet.header do %>Title<% end %>Body<%= sheet.footer do %>Save<% end %><% end %>")
      sheet = fragment(html).at_css("[data-slot=sheet]")
      assert_includes sheet["class"].split, "lc-glass"
      assert_includes sheet.at_css("[data-slot=sheet-header]")["class"].split, "sticky"
      assert_includes sheet.at_css("[data-slot=sheet-footer]")["class"].split, "bottom-0"
      assert_raises(ArgumentError) { view.lc_sheet(as: :dialog, surface: :glass) }
    end

    test "a sheet's close part is a labelled icon button that takes the caller's wiring" do
      html = view.render(inline: "<%= lc_sheet as: :dialog do |sheet| %><%= sheet.header do %><%= sheet.close 'Close', data: { action: 'form#cancel' } %><% end %><% end %>")
      close = fragment(html).at_css("[data-slot=sheet-header] > button")
      assert_equal "Close", close["aria-label"]
      assert_equal "button", close["type"]
      assert_equal "form#cancel", close["data-action"]
      assert_equal "sheet-close", close["data-slot"]
    end

    test "a sheet renders its element with the controller and detents" do
      panel = fragment(view.lc_sheet(id: "filters", popover: "auto", anchored: true, detents: "large", class: "sm:w-80", data: { action: "lc-sheet:dismiss->filters#reset" }) { "Body" }).at_css("div")
      assert_equal %w[lc-sheet lc-sheet-anchored sm:w-80], panel["class"].split
      assert_equal "auto", panel["popover"]
      assert_equal "lc-sheet lc-light-dismiss", panel["data-controller"]
      assert_equal "large", panel["data-lc-sheet-detents-value"]
      assert_equal "lc-sheet:dismiss->filters#reset", panel["data-action"]
      assert_equal "Body", panel.text

      modal = fragment(view.lc_sheet(as: :dialog, data: { controller: "picker" }) { "Body" }).at_css("dialog")
      assert_nil modal["class"]
      assert_equal "lc-sheet picker", modal["data-controller"]

      framed = fragment(view.lc_sheet(as: :dialog, size: :lg, class: "[--lc-dialog-width:42rem]", aria: { label: "New expense" }) { "Body" }).at_css("dialog")
      assert_equal view.lc_dialog_class(size: :lg, extra: "[--lc-dialog-width:42rem]").split, framed["class"].split
      assert_raises(ArgumentError) { view.lc_sheet(size: :lg) }
    end

    test "sheets preserve additional controllers and own detents" do
      sheet = fragment(view.lc_dialog(id: "edit", title: "Edit", detents: "medium large", data: { controller: "validation" }) { "Body" })
      assert_equal "lc-sheet validation", sheet.at_css("dialog")["data-controller"]
      assert_equal "medium large", sheet.at_css("dialog")["data-lc-sheet-detents-value"]
      assert_equal "edit-title", sheet.at_css("dialog")["aria-labelledby"]
    end

    test "sheets reject unknown detents and elements and anchored dialogs" do
      assert_raises(ArgumentError) { view.lc_sheet(detents: "huge") }
      assert_raises(ArgumentError) { view.lc_sheet(as: :section) }
      assert_raises(ArgumentError) { view.lc_sheet(as: :dialog, anchored: true) }
    end
  end
end
