require "test_helper"

module Lostcoords::Ui
  class BadgeTest < HelperTest
    test "a badge wraps its text in a label that can truncate" do
      badge = fragment(view.lc_badge("<Draft>")).at_css("span[data-slot=badge]")

      assert_equal %w[lc-badge lc-badge--default], badge["class"].split
      assert_equal "<Draft>", badge.at_css("> [data-slot=badge-label]").text
    end

    test "a block renders its own content" do
      badge = render('<%= lc_badge(tone: :success, shape: "round", class: "ms-auto", id: "state") do %><%= lc_icon "check" %><span>Paid</span><% end %>').at_css("#state")

      assert_equal %w[lc-badge lc-badge--success lc-badge--round ms-auto], badge["class"].split
      assert_equal %w[svg span], badge.element_children.map(&:name)
      assert_nil badge.at_css("[data-slot=badge-label]")
    end

    test "tones and shapes are strict, and :neutral is :default now" do
      Badge.values(:tone).each { |tone| assert_includes fragment(view.lc_badge("x", tone: tone)).at_css("span")["class"], "lc-badge--#{tone}" }
      assert_raises(ArgumentError) { view.lc_badge("x", tone: :neutral) }
      assert_raises(ArgumentError) { view.lc_badge("x", shape: :circle) }
      assert_equal "shape: :pill was removed in 0.24.0; use shape: :round", assert_raises(ArgumentError) { view.lc_badge("x", shape: :pill) }.message
      assert_equal "shape: :rounded was removed in 0.24.0; use shape: :square", assert_raises(ArgumentError) { view.lc_badge("x", shape: :rounded) }.message
    end
  end
end
