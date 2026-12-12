require "test_helper"

module Lostcoords::Ui
  class IconBadgeTest < HelperTest
    test "an icon badge holds a hidden library icon" do
      badge = fragment(view.lc_icon_badge(icon: "folder")).at_css("span[data-slot=icon-badge]")

      assert_equal %w[lc-icon-badge lc-icon-badge--md lc-icon-badge--default], badge["class"].split
      assert_equal "true", badge.at_css("svg")["aria-hidden"]
    end

    test "it holds an emoji or a custom glyph instead" do
      assert_equal "🍜", fragment(view.lc_icon_badge("🍜", aria: { hidden: true })).at_css("span[aria-hidden=true]").text
      assert_equal "A", render("<%= lc_icon_badge do %><b>A</b><% end %>").at_css("[data-slot=icon-badge] b").text
      assert_raises(ArgumentError) { view.lc_icon_badge("🍜", icon: "folder") }
    end

    test "size is a name or any spacing step; shape, variant and tone are classes" do
      badge = ->(**options) { fragment(view.lc_icon_badge(icon: "folder", **options)).at_css("span") }

      assert_equal %w[lc-icon-badge lc-icon-badge--xl lc-icon-badge--round lc-icon-badge--primary], badge.(size: :xl, shape: :round, tone: :primary)["class"].split
      plain = badge.(size: 7, variant: :plain)
      assert_equal %w[lc-icon-badge lc-icon-badge--plain lc-icon-badge--default], plain["class"].split
      assert_equal "--lc-icon-badge-size: calc(var(--spacing) * 7)", plain["style"]
      assert_raises(ArgumentError) { badge.(size: :huge) }
      assert_raises(ArgumentError) { badge.(shape: :star) }
      assert_raises(ArgumentError) { badge.(tone: :neutral) }
      assert_equal "shape: :circle was removed in 0.24.0; use shape: :round", assert_raises(ArgumentError) { badge.(shape: :circle) }.message
      assert_equal "shape: :plain was removed in 0.24.0; use variant: :plain", assert_raises(ArgumentError) { badge.(shape: :plain) }.message
    end
  end
end
