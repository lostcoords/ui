require "test_helper"

module Lostcoords::Ui
  class ImageTest < HelperTest
    test "the outline keeps Rails' asset srcset and the caller's classes" do
      image = fragment(view.lc_image("cafe-400.webp", alt: "Sagyo Cafe", variant: :outline,
        class: "rounded-xl", srcset: { "cafe-400.webp" => "400w" })).at_css("img")

      assert_equal "lc-image--outline rounded-xl", image["class"]
      assert_match(/\/assets\/cafe-400[^,]* 400w\z/, image["srcset"])
      assert_equal %w[400 300], [ image["width"], image["height"] ]
    end
  end
end
