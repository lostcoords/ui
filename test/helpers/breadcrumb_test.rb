require "test_helper"

module Lostcoords::Ui
  class BreadcrumbTest < HelperTest
    test "breadcrumbs link ancestors and mark the current page" do
      nav = fragment(view.lc_breadcrumb([ [ "Home", "/" ], [ "Projects" ], [ "<Launch>", "/projects/1" ] ], class: "mb-4")).at_css("nav[data-slot=breadcrumb]")
      home, projects, current = nav.css("ol > li[data-slot=breadcrumb-item]")

      assert_equal %w[lc-breadcrumb mb-4], nav["class"].split
      assert_equal "Breadcrumb", nav["aria-label"]
      assert_equal "/", home.at_css("a")["href"]
      assert_equal "true", home.at_css("svg")["aria-hidden"]
      assert_nil projects.at_css("a")
      assert_equal %w[page <Launch>], current.at_css("span").then { |span| [ span["aria-current"], span.text ] }
      assert_nil current.at_css("svg"), "nothing follows the current page"
      assert_equal "パンくずリスト", I18n.with_locale(:ja) { fragment(view.lc_breadcrumb([ "Home" ])).at_css("nav")["aria-label"] }
      assert_raises(ArgumentError) { view.lc_breadcrumb([]) }
    end
  end
end
