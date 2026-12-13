require "test_helper"

module Lostcoords::Ui
  class SkipLinkTest < HelperTest
    test "the skip link points at the main content" do
      link = fragment(view.lc_skip_link).at_css("a[data-slot=skip-link]")
      assert_equal %w[#main lc-skip-link], [ link["href"], link["class"] ]
      assert_equal "Skip to main content", link.text

      custom = fragment(view.lc_skip_link("#content", label: "Skip navigation", class: "print:hidden")).at_css("a")
      assert_equal %w[#content Skip\ navigation], [ custom["href"], custom.text ]
      assert_equal %w[lc-skip-link print:hidden], custom["class"].split
    end
  end
end
