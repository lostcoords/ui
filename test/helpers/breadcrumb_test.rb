require "test_helper"

module Lostcoords::Ui
  class BreadcrumbTest < HelperTest
    test "breadcrumbs link ancestors and mark the current page" do
      html = fragment(view.lc_breadcrumb([ [ "Projects", "/p" ], "Website" ]))
      assert_equal "Breadcrumb", html.at_css("nav")["aria-label"]
      assert_equal "/p", html.at_css("li:first-child a")["href"]
      assert_equal "page", html.at_css("li:last-child span")["aria-current"]
      assert_equal 1, html.css("svg").size
      assert_raises(ArgumentError) { view.lc_breadcrumb([]) }
    end
  end
end
