require "test_helper"

module Lostcoords::Ui
  class IconButtonTest < HelperTest
    test "an icon button is named by its label and is a ghost circle by default" do
      button = fragment(view.lc_icon_button("Close", icon: "x-mark")).at_css("button")

      assert_equal "button", button["type"]
      assert_equal "Close", button["aria-label"]
      assert_equal "icon-button", button["data-slot"]
      assert_equal %w[lc-icon-button lc-icon-button--ghost lc-icon-button--md], button["class"].split
      assert_equal "true", button.at_css("svg")["aria-hidden"]
    end

    test "size, icon size, shape, variant and tone are classes" do
      button = fragment(view.lc_icon_button("Delete", icon: "trash", size: :sm, icon_size: :lg, shape: :square, variant: :outline, tone: :destructive)).at_css("button")
      assert_equal %w[lc-icon-button lc-icon-button--outline lc-icon-button--destructive lc-icon-button--sm lc-icon-button--icon-lg lc-icon-button--square], button["class"].split

      glass = fragment(view.lc_icon_button("Add", icon: "plus", variant: :glass)).at_css("button")
      assert_equal %w[lc-icon-button lc-icon-button--glass lc-icon-button--md lc-glass lc-glass--bar], glass["class"].split
      assert_raises(ArgumentError) { view.lc_icon_button("Add", icon: "plus", shape: :star) }
      assert_equal %w[lc-icon-button lc-icon-button--ghost lc-icon-button--md], fragment(view.lc_icon_button("Add", icon: "plus", shape: :round)).at_css("button")["class"].split
      assert_equal "shape: :circle was removed in 0.24.0; use shape: :round", assert_raises(ArgumentError) { view.lc_icon_button("Add", icon: "plus", shape: :circle) }.message
      assert_raises(ArgumentError) { view.lc_icon_button("Add", icon: "plus", icon_size: :xl) }
    end

    test "it needs a name and an icon or a block" do
      assert_raises(ArgumentError) { view.lc_icon_button("", icon: "plus") }
      assert_raises(ArgumentError) { view.lc_icon_button("Add", icon: "plus", aria: { label: "" }) }
      assert_raises(ArgumentError) { view.lc_icon_button("Add") }
      custom = render('<%= lc_icon_button("Account") do %><span class="initials">AL</span><% end %>').at_css("button")
      assert_equal "AL", custom.at_css(".initials").text
      assert_nil custom.at_css("svg")
    end

    test "links and button forms take the same look" do
      link = fragment(view.lc_icon_button_link_to("Settings", "/settings", icon: "cog-6-tooth")).at_css("a")
      assert_equal "/settings", link["href"]
      assert_equal "Settings", link["aria-label"]
      assert_raises(ArgumentError) { view.lc_icon_button_link_to("Settings", "/settings", icon: "cog-6-tooth", disabled: true) }

      form = fragment(view.lc_icon_button_to("Remove", "/items/1", icon: "trash", method: :delete, form_attributes: { data: { turbo_frame: "_top" } })).at_css("form")
      assert_equal "delete", form.at_css("input[name=_method]")["value"]
      assert_equal "lc-button-form", form["class"]
      assert_equal "_top", form["data-turbo-frame"]
      assert_equal "Remove", form.at_css("button")["aria-label"]
    end

    test "tooltip: true echoes the label without describing the button twice" do
      html = fragment(view.lc_icon_button("Copy link", icon: "link", tooltip: true))
      tooltip = html.at_css("[data-slot=tooltip]")
      content = tooltip.at_css("[data-slot=tooltip-content]")

      assert_equal "Copy link", content.text
      assert_equal "true", content["aria-hidden"]
      assert_nil content["role"]
      assert_nil tooltip.at_css("button")["aria-describedby"]
    end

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

    test "tooltip text describes the button through a random id, so ids never repeat across renders" do
      first, second = Array.new(2) { fragment(view.lc_icon_button("Copy link", icon: "link", tooltip: "Anyone with the link can view")) }
      content = first.at_css("[data-slot=tooltip-content]")

      assert_equal "tooltip", content["role"]
      assert_match(/\Alc-tooltip-[A-Za-z0-9]{8}\z/, content["id"])
      assert_equal content["id"], first.at_css("button")["aria-describedby"]
      assert_equal "Copy link", first.at_css("button")["aria-label"]
      refute_equal content["id"], second.at_css("[data-slot=tooltip-content]")["id"]
      assert_nil fragment(view.lc_icon_button("Copy link", icon: "link", tooltip: false)).at_css("[data-slot=tooltip]")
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


    test "elevated is a class, and not for a glass one that already floats" do
      assert_includes fragment(view.lc_icon_button("Back", icon: "arrow-left", elevated: true)).at_css("button")["class"].split, "lc-icon-button--elevated"
      assert_includes fragment(view.lc_icon_button_link_to("Back", "/", icon: "arrow-left", elevated: true)).at_css("a")["class"].split, "lc-icon-button--elevated"
      assert_raises(ArgumentError) { view.lc_icon_button("Back", icon: "arrow-left", variant: :glass, elevated: true) }
    end
  end
end
