require "test_helper"

module Lostcoords::Ui
  class ListGroupTest < HelperTest
    test "collapsible: true makes a titled row a disclosure whose block opens below it" do
      row = render('<%= lc_list_group do %><%= lc_list_row("Other devices", subtitle: "2", icon: "device-phone-mobile", collapsible: true, open: true) do %><p>List</p><% end %><% end %>').at_css("li > details")

      assert_equal %w[lc-list-row lc-list-row--padding-none lc-collapsible], row["class"].split
      assert row.key?("open")
      assert_nil row["data-controller"]
      summary = row.at_css("> summary.lc-list-item")
      assert_equal "Other devices", summary.at_css("[data-slot=list-item-title]").text
      assert summary.at_css("> svg[data-slot=collapsible-indicator]")
      assert_equal "List", row.at_css("> [data-slot=collapsible-content] > p").text
      assert_raises(ArgumentError) { view.lc_list_row(collapsible: true) { "" } }
      assert_raises(ArgumentError) { view.lc_list_row("x", collapsible: true, href: "/x") }
      assert_raises(ArgumentError) { view.lc_list_row("x", open: true) }
    end

    test "a row link says which row is chosen: current: on a link, pressed: on a button" do
      state = ->(*arguments, **options) { fragment(view.lc_row_link(*arguments, **options) { "Row" }).children.first }

      assert_equal "true", state.("/a", current: true)["aria-current"]
      assert_equal "page", state.("/a", current: :page)["aria-current"]
      assert_equal %w[true false], [ state.(pressed: true)["aria-pressed"], state.(pressed: false)["aria-pressed"] ]
      assert_nil state.(as: :label)["aria-pressed"]
      assert_raises(ArgumentError) { state.(current: true) }
      assert_raises(ArgumentError) { state.("/a", pressed: true) }
      assert_raises(ArgumentError) { state.("/a", current: :location) }
      assert_raises(ArgumentError) { state.("/a", picked: true) }
    end

    test "a row link's current: :auto marks the page the reader is on" do
      controller = ApplicationController.new
      controller.request = ActionDispatch::TestRequest.create("PATH_INFO" => "/members")
      rows = fragment(controller.view_context.render(inline: '<%= lc_row_link("/members", current: :auto) { "A" } %><%= lc_row_link("/plans", current: :auto) { "B" } %>')).css("a")

      assert_equal [ "page", nil ], rows.map { it["aria-current"] }
    end
  end
end
