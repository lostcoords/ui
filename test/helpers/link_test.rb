require "test_helper"

module Lostcoords::Ui
  class LinkTest < HelperTest
    test "links take a tone and need a URL" do
      link = fragment(view.lc_link("Guide", "/guide", tone: :muted)).at_css("a")
      assert_includes link["class"].split, "text-muted-foreground"
      assert_raises(ArgumentError) { view.lc_link("Guide", nil) }
      assert_raises(ArgumentError) { view.lc_link("Guide", "/", tone: :loud) }
    end
  end
end
