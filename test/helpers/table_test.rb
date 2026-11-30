require "test_helper"

module Lostcoords::Ui
  class TableTest < HelperTest
    test "lc_table renders a native table with the kit class and merges attributes" do
      html = view.lc_table(id: "members", class: "mt-4", aria: { label: "Members" }, data: { controller: "sort" }) { view.tag.tr(view.tag.td("Ana")) }
      table = fragment(html).at_css("table#members")
      assert_equal "Ana", table.at_css("tr > td").text
      assert_equal "Members", table["aria-label"]
      assert_equal "sort", table["data-controller"]
      assert_includes table["class"].split, "lc-table"
      assert_includes table["class"].split, "mt-4"
    end

    test "lc_table_class takes extra" do
      assert_includes view.lc_table_class.split, "lc-table"
      classes = view.lc_table_class(extra: "text-xs").split
      assert_includes classes, "lc-table"
      assert_includes classes, "text-xs"
      assert_not_includes classes, "text-sm"
    end
  end
end
