require "test_helper"

module Lostcoords::Ui
  class IconButtonTest < HelperTest
    test "with tooltip:, class: and the rest place the tooltip around the button, and button_attributes: reach the button" do
      html = fragment(view.lc_icon_button("Locate me", icon: "map-pin", tooltip: true, class: "max-lg:hidden", data: { controller: "map" },
        button_attributes: { id: "locate", disabled: true, data: { action: "map#locate" } }))
      tooltip = html.at_css("[data-slot=tooltip]")
      button = tooltip.at_css("button")

      assert_equal %w[lc-tooltip max-lg:hidden], tooltip["class"].split
      assert_equal "map", tooltip["data-controller"]
      assert_equal %w[locate disabled map#locate], [ button["id"], button["disabled"], button["data-action"] ]
      assert_not_includes button["class"].split, "max-lg:hidden"
      assert_match(/lc_icon_button with tooltip: puts disabled: on the span around the button; pass it in button_attributes:/,
        assert_raises(ArgumentError) { view.lc_icon_button("Locate me", icon: "map-pin", tooltip: true, disabled: true) }.message)

      plain = fragment(view.lc_icon_button("Locate me", icon: "map-pin", class: "ms-auto", button_attributes: { data: { action: "map#locate" } })).at_css("button")
      assert_equal [ true, "map#locate" ], [ plain["class"].split.include?("ms-auto"), plain["data-action"] ]

      form = fragment(view.lc_icon_button_to("Mark", "/marks", icon: "check", tooltip: true, method: :delete, class: "shrink-0"))
      assert_equal %w[lc-tooltip shrink-0], form.at_css("[data-slot=tooltip]")["class"].split
      assert_equal "delete", form.at_css("form input[name=_method]")["value"]
    end

    test "count: draws a badge that describes the button, and none for 0" do
      button = fragment(view.lc_icon_button("Filters", icon: "adjustments-horizontal", count: 3, id: "filters")).at_css("button")
      badge = button.at_css("[data-slot=icon-button-count]")

      assert_equal "3", badge["data-count"]
      assert_equal "true", badge["aria-hidden"]
      assert_equal "", badge.text, "the button holds no text its name leaves out"
      assert_equal "3", button.at_css("#filters-count[hidden]").text
      assert_equal "filters-count", button["aria-describedby"]
      assert_equal "Filters", button["aria-label"]

      link = fragment(view.lc_icon_button_link_to("Inbox", "/inbox", icon: "inbox", count: 120, count_label: "%{count} unread", aria: { describedby: "hint" })).at_css("a")
      assert_equal "99+", link.at_css("[data-slot=icon-button-count]")["data-count"]
      description = link.at_css("[hidden]")
      assert_equal "120 unread", description.text
      assert_equal [ "hint", description["id"] ], link["aria-describedby"].split

      form = fragment(view.lc_icon_button_to("Requests", "/requests", icon: "user-plus", count: 2))
      assert_equal "2", form.at_css("button [data-slot=icon-button-count]")["data-count"]

      none = fragment(view.lc_icon_button("Filters", icon: "adjustments-horizontal", count: 0)).at_css("button")
      assert_nil none.at_css("[data-slot=icon-button-count]")
      assert_nil none["aria-describedby"]
      assert_raises(ArgumentError) { view.lc_icon_button("Filters", icon: "funnel", count: -1) }
      assert_raises(ArgumentError) { view.lc_icon_button("Filters", icon: "funnel", count: "3") }
      assert_raises(ArgumentError) { view.lc_icon_button("Filters", icon: "funnel", count_label: "%{count} on") }
    end
  end
end
