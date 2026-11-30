require "test_helper"

module Lostcoords::Ui
  class PagerTest < HelperTest
    test "pagers link previous and next pages" do
      html = fragment(view.lc_pager(previous: [ "Button", "/button" ], next: [ "Card", "/card" ]))
      assert_equal "prev", html.at_css("a[href='/button']")["rel"]
      assert_includes html.at_css("a[rel=next]").text, "Card"
      compact = fragment(view.lc_pager(next: [ "Card", "/card" ], compact: true))
      assert_equal "Next: Card", compact.at_css("a")["aria-label"]
      assert_equal 1, compact.css("a").size
      assert_raises(ArgumentError) { view.lc_pager }
    end
  end
end
