require "test_helper"

module Lostcoords::Ui
  class IconBadgeTest < HelperTest
    test "decorative icons support both shapes and feedback tones" do
      html = view.lc_icon_badge(icon: "check", shape: :circle, size: :sm, tone: :success)
      icon = fragment(html).at_css("span")
      assert_includes icon["class"].split, "rounded-full"
      assert_includes icon["class"].split, "text-success"
      assert_equal "true", icon.at_css("svg")["aria-hidden"]
      assert_raises(ArgumentError) { view.lc_icon_badge(icon: "check", shape: :missing) }
    end

    test "icon badge sizes keep the 0.7 sizes" do
      assert_equal [ 6.5, 10, 12, 14 ], %i[sm md lg xl].map { |size| icon_badge_size(view.lc_icon_badge_class(size: size)) }
    end

    test "a plain icon badge drops the tile and enlarges the glyph" do
      classes = view.lc_icon_badge_class(size: :lg, shape: :plain, tone: :success).split

      assert_includes classes, "bg-transparent"
      assert_includes classes, "rounded-none"
      assert_includes classes, "text-success"
      assert_includes classes, "[--lc-icon-badge-font-scale-default:0.875]"
      assert_not_includes classes, "bg-success-soft"
      assert_not_includes classes, "[--lc-icon-badge-font-scale-default:0.5]"
    end

    test "icon badges hold an emoji or custom glyph instead of a library icon" do
      emoji = fragment(view.lc_icon_badge("🍜", aria: { hidden: true })).at_css("span[data-slot=icon-badge]")
      glyph = fragment(view.lc_icon_badge(size: :lg) { view.tag.b("A") }).at_css("span[data-slot=icon-badge] b")

      assert_equal "🍜", emoji.text
      assert_equal "true", emoji["aria-hidden"]
      assert_nil emoji.at_css("svg")
      assert_equal "A", glyph.text
      assert_raises(ArgumentError) { view.lc_icon_badge("🍜", icon: "folder") }
    end

    test "an icon badge hides its icon from assistive technology" do
      assert_equal "true", fragment(view.lc_icon_badge(icon: "check")).at_css("svg")["aria-hidden"]
    end

    test "icon badges reject an unknown tone and size" do
      assert_raises(ArgumentError) { view.lc_icon_badge(icon: "check", tone: :missing) }
      assert_raises(ArgumentError) { view.lc_icon_badge(icon: "check", size: :missing) }
    end

    test "spacing steps size icon badges between the named sizes" do
      assert_equal [ 6, 7, 11 ], [ 6, 7, 11 ].map { |size| icon_badge_size(view.lc_icon_badge_class(size: size)) }
      assert_raises(ArgumentError) { view.lc_icon_badge("🍜", size: 9) }
    end

    test "icons scale from the effective size unless a font size is pinned" do
      badge = view.lc_icon_badge_class(size: :lg)

      assert_includes badge, "text-[length:var(--lc-icon-badge-font-size,calc(var(--lc-icon-badge-size,var(--lc-icon-badge-size-default,"
      assert_includes badge, "[--lc-icon-badge-font-scale-default:0.5]"
    end

    private
      def icon_badge_size(classes) = classes[/--lc-icon-badge-size-default:--spacing\(([\d.]+)\)\]/, 1]&.to_f || 10
  end
end
