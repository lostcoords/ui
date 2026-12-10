require "test_helper"

module Lostcoords::Ui
  class InViewTest < HelperTest
    test "a reveal is watched once, at a fifth on screen, with its content inside" do
      reveal = render('<%= lc_reveal(class: "mt-8") do %><p>Hello</p><% end %>').at_css("div")

      assert_equal %w[lc-reveal mt-8], reveal["class"].split
      assert reveal.key?("data-lc-in-view-watch")
      assert reveal.key?("data-lc-in-view-once")
      assert_equal "0.2", reveal["data-lc-in-view-threshold"]
      assert_nil reveal["data-lc-in-view-margin"]
      assert_nil reveal["data-lc-in-view"], "the script marks it once it is on screen"
      assert_equal "Hello", reveal.at_css("p").text
    end

    test "as:, once:, threshold: and margin: reach the element and the marker" do
      reveal = fragment(view.lc_reveal(as: :section, once: false, threshold: 0.5, margin: "0px 0px -10% 0px")).at_css("section")

      assert_nil reveal["data-lc-in-view-once"]
      assert_equal "0.5", reveal["data-lc-in-view-threshold"]
      assert_equal "0px 0px -10% 0px", reveal["data-lc-in-view-margin"]
      assert_raises(ArgumentError) { view.lc_reveal(threshold: 2) }
      assert_raises(ArgumentError) { view.lc_reveal(threshold: "half") }
    end
  end
end
