require "test_helper"

module Lostcoords::Ui
  class SkipLinkTest < HelperTest
    test "the skip link points at the main content and stays hidden until focused" do
      skip = fragment(view.lc_skip_link).at_css("a")
      assert_equal [ "#main", "Skip to content" ], [ skip["href"], skip.text ]
      assert_includes skip["class"].split, "sr-only"
    end
  end
end
