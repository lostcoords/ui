require "test_helper"

module Lostcoords::Ui
  class TableTest < HelperTest
    test "a table sits in a focusable, named region that scrolls" do
      html = render('<%= lc_table(label: "Recent activity", id: "activity", class: "min-w-80") do %><tbody><tr><td>One</td></tr></tbody><% end %>')
      region = html.at_css("div[data-slot=table-scroll]")
      table = region.at_css("> table#activity")

      assert_equal %w[lc-table-scroll region 0 Recent\ activity], [ region["class"], region["role"], region["tabindex"], region["aria-label"] ]
      assert_equal %w[lc-table min-w-80], table["class"].split
      assert_equal "One", table.at_css("td").text
    end

    test "a heading on the page can name the region, and a scrolling table needs a name" do
      region = fragment(view.lc_table(aria: { labelledby: "members-title" }) { "" }).at_css("[role=region]")

      assert_equal "members-title", region["aria-labelledby"]
      assert_nil region.at_css("table")["aria-labelledby"]
      assert_raises(ArgumentError) { view.lc_table { "" } }
    end

    test "scroll: false is the bare table" do
      html = fragment(view.lc_table(scroll: false, label: "Totals") { "" })

      assert_nil html.at_css("[role=region]")
      assert_equal %w[lc-table Totals], html.at_css("table").then { |table| [ table["class"], table["aria-label"] ] }
    end
  end
end
