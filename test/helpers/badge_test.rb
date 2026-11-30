require "test_helper"

module Lostcoords::Ui
  class BadgeTest < HelperTest
    test "pill badges are fully rounded with wider padding and keep their tone" do
      badge = fragment(view.lc_badge("You", tone: :primary, shape: :pill)).at_css("span")
      classes = badge["class"].split

      assert_equal "You", badge.text
      assert_equal "primary", badge["data-tone"]
      assert_includes classes, "rounded-full"
      assert_includes classes, "px-2.5"
      assert_includes classes, "text-primary-soft-foreground"
      assert_not_includes classes, "rounded-lg"
      assert_not_includes classes, "px-2"
      assert_equal view.lc_badge_class, view.lc_badge_class(shape: :rounded)
      assert_raises(ArgumentError) { view.lc_badge("You", shape: :circle) }
    end

    test "badges and eyebrows support escaped text and captured content" do
      assert_equal "<new>", fragment(view.lc_badge("<new>")).at_css("span").text
      html = view.lc_badge(id: "label") { view.tag.strong("New") }
      assert_equal "New", fragment(html).at_css("span#label strong").text
    end

    test "badges reject an unknown tone" do
      assert_raises(ArgumentError) { view.lc_badge("New", tone: :missing) }
    end

    test "badges take every feedback tone" do
      BadgeHelper::BADGE_TONES.each_key do |tone|
        assert view.lc_badge("Feedback", tone: tone).present?
      end
    end
  end
end
