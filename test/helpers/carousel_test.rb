require "test_helper"

module Lostcoords::Ui
  class CarouselTest < HelperTest
    def carousel(count = 3, **options)
      render(<<~ERB).at_css("section")
        <%= lc_carousel label: "Photos", **#{options.inspect} do |carousel| %>
          <% #{count}.times do |index| %><%= carousel.slide(class: "photo") { "Photo \#{index + 1}" } %><% end %>
        <% end %>
      ERB
    end

    test "a carousel is a named region of slides, each one of the count" do
      root = carousel
      assert_equal [ "carousel", "Photos", "lc-carousel" ], [ root["aria-roledescription"], root["aria-label"], root["data-controller"] ]
      slides = root.css("[data-slot=carousel-viewport] > [data-slot=carousel-slide]")
      assert_equal [ "1 of 3", "2 of 3", "3 of 3" ], slides.map { |slide| slide["aria-label"] }
      assert_equal %w[group slide photo], [ slides.first["role"], slides.first["aria-roledescription"], slides.first["class"] ]
      assert_equal "0", root.at_css("[data-slot=carousel-viewport]")["tabindex"]
    end

    test "a carousel reads in the page's language" do
      I18n.with_locale(:ja) do
        root = carousel(2)
        assert_equal "カルーセル", root["aria-roledescription"]
        assert_equal "2枚中1枚目", root.at_css("[data-slot=carousel-slide]")["aria-label"]
      end
    end
  end
end
