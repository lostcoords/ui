require "test_helper"

module Lostcoords::Ui
  class DescriptionListTest < HelperTest
    test "description lists pair terms and details" do
      html = render('<%= lc_description_list do |list| %><%= list.item "Owner", "Ada" %><%= list.item("Plan") { "Pro" } %><% end %>')
      assert_equal %w[Owner Plan], html.css("dt").map(&:text)
      assert_equal %w[Ada Pro], html.css("dd").map(&:text)
    end
  end
end
