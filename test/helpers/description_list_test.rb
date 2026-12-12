require "test_helper"

module Lostcoords::Ui
  class DescriptionListTest < HelperTest
    test "description lists pair terms and details" do
      html = render('<%= lc_description_list(id: "meta", class: "max-w-md") do |list| %><%= list.item "Owner", "<Ada>" %><%= list.item("Plan", class: "items-center") do %><b>Team</b><% end %><% end %>')
      list = html.at_css("dl#meta")
      owner, plan = list.css("> div[data-slot=description-list-item]")

      assert_equal %w[lc-description-list max-w-md], list["class"].split
      assert_equal %w[Owner <Ada>], [ owner.at_css("dt[data-slot=description-list-term]").text, owner.at_css("dd[data-slot=description-list-detail]").text ]
      assert_equal "items-center", plan["class"]
      assert_equal "Team", plan.at_css("dd b").text
    end
  end
end
