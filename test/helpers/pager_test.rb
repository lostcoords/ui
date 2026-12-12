require "test_helper"

module Lostcoords::Ui
  class PagerTest < HelperTest
    test "a pager links the previous and next pages" do
      nav = fragment(view.lc_pager(previous: [ "Button", "/button" ], next: [ "Card", "/card" ])).at_css("nav.lc-pager")
      assert_equal "Pages", nav["aria-label"]
      previous, following = nav.css("a")
      assert_equal [ "/button", "prev" ], [ previous["href"], previous["rel"] ]
      assert_equal [ "/card", "next" ], [ following["href"], following["rel"] ]
      assert_equal "Card", following.at_css("[data-slot=pager-title]").text
      assert_equal "Next", following.at_css("[data-slot=pager-direction]").text
    end

    test "a pager with one page keeps the next one at the end" do
      nav = fragment(view.lc_pager(next: [ "Card", "/card" ])).at_css("nav")
      assert_equal %w[span a], nav.element_children.map(&:name)
      assert_equal "true", nav.at_css("> span")["aria-hidden"]
    end

    test "an icons pager is a pair of arrow buttons named by the pages" do
      nav = fragment(view.lc_pager(next: [ "Card", "/card" ], variant: :icons)).at_css("nav")
      assert_equal "lc-pager lc-pager--icons", nav["class"]
      link = nav.at_css("a")
      assert_equal 1, nav.element_children.size
      assert_equal "Next: Card", link["aria-label"]
      assert_includes link["class"].split, "lc-icon-button"
    end

    test "a pager needs a page" do
      assert_raises(ArgumentError) { view.lc_pager }
      error = assert_raises(ArgumentError) { view.lc_pager(next: [ "Card", "/card" ], compact: true) }
      assert_match(/lc_pager has no compact: option/, error.message)
    end
  end
end
