require "test_helper"

module Lostcoords::Ui
  class IconTest < HelperTest
    test "an icon of the app's own is a file in app/assets/icons, drawn in the text colour, and wins over a Heroicon" do
      icon = fragment(view.lc_icon("rubyonrails")).at_css("svg")
      assert_equal "lc-icon", icon["class"]
      assert_match(/\Alight-dark\(oklch/, icon["fill"], "the file's own fill is kept")
      assert_equal "0 0 24 24", icon["viewbox"]
      assert_equal "http://www.w3.org/2000/svg", icon["xmlns"]
      assert_nil icon["role"]
      assert_nil icon.at_css("title")
      assert icon.at_css("path")
      assert_equal "Rails", fragment(view.lc_icon("rubyonrails", label: "Rails")).at_css("svg")["aria-label"]

      Dir.mktmpdir do |dir|
        File.write(File.join(dir, "check.svg"), %(<svg viewBox="0 0 8 8"><title>Own</title><rect width="8" height="8"/></svg>))
        Icons.directory = Pathname(dir)
        own = fragment(view.lc_icon("check")).at_css("svg")
        assert_equal "0 0 8 8", own["viewbox"]
        assert_equal "currentColor", own["fill"], "a file with no fill draws in the text colour"
        assert own.at_css("rect")
        assert_raises(ArgumentError) { view.lc_icon("missing") }
      ensure
        Icons.directory = nil
      end
    end
  end
end
