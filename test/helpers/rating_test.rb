require "test_helper"

module Lostcoords::Ui
  class RatingTest < HelperTest
    test "a shown rating is an image that reads its value" do
      rating = fragment(view.lc_rating(value: 4.5)).at_css("span")
      assert_equal %w[lc-rating lc-rating--display], rating["class"].split
      assert_equal "img", rating["role"]
      assert_equal "4.5 out of 5", rating["aria-label"]
      assert_includes rating["style"], "--_lc-rating-fill: 90.0%"
      assert_equal "3 out of 5", fragment(view.lc_rating(value: 3)).at_css("span")["aria-label"]
      I18n.with_locale(:es) { assert_equal "4.5 de 5", fragment(view.lc_rating(value: 4.5)).at_css("span")["aria-label"] }
    end
  end
end
