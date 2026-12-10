require "test_helper"

module Lostcoords::Ui
  class RatingTest < HelperTest
    test "an input is a fieldset of native radios, one per star" do
      fieldset = fragment(view.lc_rating(name: "review[stars]", label: "Your rating", value: 4)).at_css("fieldset")
      assert_equal %w[lc-fieldset lc-rating], fieldset["class"].split
      assert_equal "Your rating", fieldset.at_css("legend").text
      radios = fieldset.css("[data-slot=rating-star] > input[type=radio][name='review[stars]']")
      assert_equal %w[1 2 3 4 5], radios.map { |radio| radio["value"] }
      assert_equal [ "1 star", "2 stars" ], radios.first(2).map { |radio| radio["aria-label"] }
      assert_equal "4", fieldset.at_css("input[checked]")["value"]
    end

    test "clearable starts with a choice of no stars" do
      fieldset = fragment(view.lc_rating(name: "stars", label: "Rating", clearable: true, max: 3)).at_css("fieldset")
      clear = fieldset.at_css("[data-slot=rating-items] > [data-slot=rating-clear]:first-child input")
      assert_equal "", clear["value"]
      assert_equal "No rating", clear["aria-label"]
      assert clear["checked"]
      assert_equal 3, fieldset.css("[data-slot=rating-star]").size
    end

    test "an input takes the fieldset's hint and error" do
      fieldset = fragment(view.lc_rating(name: "stars", label: "Rating", id: "stars", error: "Choose a rating")).at_css("fieldset")
      assert_equal "stars-error", fieldset["aria-describedby"]
      assert_equal "true", fieldset["data-invalid"]
    end

    test "a shown rating is an image that reads its value" do
      rating = fragment(view.lc_rating(value: 4.5)).at_css("span")
      assert_equal %w[lc-rating lc-rating--display], rating["class"].split
      assert_equal "img", rating["role"]
      assert_equal "4.5 out of 5", rating["aria-label"]
      assert_includes rating["style"], "--_lc-rating-fill: 90.0%"
      assert_equal "3 out of 5", fragment(view.lc_rating(value: 3)).at_css("span")["aria-label"]
      I18n.with_locale(:es) { assert_equal "4.5 de 5", fragment(view.lc_rating(value: 4.5)).at_css("span")["aria-label"] }
    end

    test "a rating checks its value and its label" do
      assert_raises(ArgumentError) { view.lc_rating(name: "stars") }
      assert_raises(ArgumentError) { view.lc_rating(name: "stars", label: "Rating", value: 4.5) }
      assert_raises(ArgumentError) { view.lc_rating(name: "stars", label: "Rating", value: 6) }
      assert_raises(ArgumentError) { view.lc_rating(value: 7) }
      assert_raises(ArgumentError) { view.lc_rating(value: 3, max: 0) }
    end
  end
end
