require "test_helper"

module Lostcoords::Ui
  class ToggleGroupTest < HelperTest
    test "a button group is a radio group whose selection lives in lc-selection" do
      html = render('<%= lc_toggle_group(label: "View", value: "list") do %><%= lc_toggle_group_item "List", value: "list" %><%= lc_toggle_group_item "Board", value: "board" %><% end %>')
      group = html.at_css("[data-slot=toggle-group]")
      list, board = group.css("button")

      assert_equal "radiogroup", group["role"]
      assert_equal "View", group["aria-label"]
      assert_equal "lc-selection", group["data-controller"]
      assert_equal "list", group["data-lc-selection-value-value"]
      assert_equal %w[lc-toggle-group lc-toggle-group--segmented], group["class"].split
      assert_equal %w[radio true], [ list["role"], list["aria-checked"] ]
      assert_equal "false", board["aria-checked"]
      assert_equal "board", board["data-value"]
      assert_nil list["class"], "a segmented item is styled through its slot"
      assert_equal "toggle-group-item", list["data-slot"]
    end

    test "a button group with no value selects nothing" do
      html = render('<%= lc_toggle_group(label: "View") do %><%= lc_toggle_group_item "List" %><%= lc_toggle_group_item "Board" %><% end %>')
      assert_equal %w[false false], html.css("button").map { |button| button["aria-checked"] }
      assert_equal %w[List Board], html.css("button").map { |button| button["data-value"] }
    end

    test "a named group wraps native radios and checks the group's value" do
      html = render('<%= lc_toggle_group(label: "Split", name: "split", value: "equal") do %><%= lc_toggle_group_item "Equal", value: "equal" %><%= lc_toggle_group_item "Exact", value: "exact", disabled: true, input_attributes: { data: { action: "form#refresh" } } %><% end %>')
      group = html.at_css("[data-slot=toggle-group]")
      equal, exact = group.css("label")

      assert_equal "radiogroup", group["role"]
      assert_nil group["data-controller"]
      assert equal.at_css("input[type=radio][name=split][value=equal]").key?("checked")
      refute exact.at_css("input").key?("checked")
      assert exact.at_css("input").key?("disabled")
      assert_nil exact["disabled"]
      assert_equal "form#refresh", exact.at_css("input")["data-action"]
      assert_equal "lc-sr-only", equal.at_css("input")["class"]
      error = assert_raises(ActionView::Template::Error) { view.render(inline: '<%= lc_toggle_group(label: "Split", name: "split") do %><%= lc_toggle_group_item "Equal", input: { id: "x" } %><% end %>') }
      assert_match(/lc_toggle_group_item has no input: option; did you mean input_attributes:\?/, error.message)
    end

    test "a nav group renders links and marks the current one" do
      html = render('<%= lc_toggle_group(label: "Period", as: :nav) do %><%= lc_toggle_group_item "Week", href: "/week", current: :page %><%= lc_toggle_group_item "Month", href: "/month" %><% end %>')
      nav = html.at_css("nav[data-slot=toggle-group]")

      assert_equal "Period", nav["aria-label"]
      assert_nil nav["role"]
      assert_equal "page", nav.at_css("a[href='/week']")["aria-current"]
      assert_nil nav.at_css("a[href='/month']")["aria-current"]
      assert_raises(ArgumentError) { view.lc_toggle_group(label: "Period", as: :nav, name: "period") }
    end

    test "items take only the arguments of their kind of group" do
      [ '<%= lc_toggle_group_item "Week", href: "/week" %>', '<%= lc_toggle_group_item "Week", checked: true %>' ].each do |item|
        assert_raises(ActionView::Template::Error, ArgumentError) { view.render(inline: "<%= lc_toggle_group(label: \"Period\") do %>#{item}<% end %>") }
      end
      assert_raises(ActionView::Template::Error, ArgumentError) { view.render(inline: '<%= lc_toggle_group(label: "Period", as: :nav) do %><%= lc_toggle_group_item "Week" %><% end %>') }
      assert_raises(ActionView::Template::Error, ArgumentError) { view.render(inline: '<%= lc_toggle_group(label: "Period", name: "p") do %><%= lc_toggle_group_item "Week", selected: true %><% end %>') }
      assert_match(/lc_toggle_group_item has no active: option; did you mean/, assert_raises(ArgumentError) { view.lc_toggle_group_item("Week", active: true) }.message)
      assert_raises(ArgumentError) { view.lc_toggle_group_item("Week", selected: "yes") }
    end

    test "pills are toggle chips, sized by the group" do
      html = render('<%= lc_toggle_group(label: "Tags", variant: :pills, size: :sm, name: "tag", value: "") do %><%= lc_toggle_group_item "All", value: "" %><%= lc_toggle_group_item "Food", value: "food", icon: "cake" %><% end %>')
      group = html.at_css("[data-slot=toggle-group]")

      assert_equal %w[lc-toggle-group lc-toggle-group--pills], group["class"].split
      assert_equal [ %w[lc-toggle lc-toggle--filled lc-toggle--sm] ] * 2, group.css("label").map { |label| label["class"].split }
      assert group.at_css("input[value='']").key?("checked")
      assert_equal "inline-start", group.at_css("svg")["data-icon"]
    end

    test "layout and scroll shape the group, each for the variant it belongs to" do
      classes = ->(**options) { fragment(view.lc_toggle_group(label: "View", **options)).at_css("[data-slot=toggle-group]")["class"].split }

      assert_equal %w[lc-toggle-group lc-toggle-group--segmented lc-toggle-group--stacked], classes.(layout: :stacked)
      assert_equal %w[lc-toggle-group lc-toggle-group--segmented lc-toggle-group--adaptive lc-toggle-group--scroll], classes.(layout: :adaptive, scroll: true)
      assert_equal %w[lc-toggle-group lc-toggle-group--pills lc-toggle-group--scroll], classes.(variant: :pills, scroll: true)
      assert_equal %w[lc-toggle-group lc-toggle-group--pills lc-toggle-group--scroll-narrow], classes.(variant: :pills, scroll: "narrow")
      assert_raises(ArgumentError) { classes.(scroll: :narrow) }
      assert_equal %w[lc-toggle-group lc-toggle-group--segmented lc-toggle-group--grid], classes.(layout: :grid, columns: 3)
      assert_equal "--_lc-toggle-columns: 3", fragment(view.lc_toggle_group(label: "View", layout: :grid, columns: 3)).at_css("[data-slot=toggle-group]")["style"]
      assert_raises(ArgumentError) { classes.(layout: :grid) }
      assert_raises(ArgumentError) { classes.(columns: 2) }
      assert_raises(ArgumentError) { classes.(layout: :grid, columns: 7) }
      assert_raises(ArgumentError) { classes.(layout: :grid, columns: 2, scroll: true) }
      assert_raises(ArgumentError) { classes.(variant: :pills, layout: :grid, columns: 2) }
      assert_raises(ArgumentError) { classes.(size: :sm) }
      assert_raises(ArgumentError) { classes.(variant: :pills, layout: :stacked) }
      assert_raises(ArgumentError) { classes.(label: "") }
    end

    test "an icon-only segmented item keeps its label as the name" do
      html = render('<%= lc_toggle_group(label: "Align") do %><%= lc_toggle_group_item "Left", icon: "bars-3-bottom-left", icon_only: true %><% end %>')
      item = html.at_css("button")

      assert_equal "true", item["data-icon-only"]
      assert_equal "Left", item.at_css(".lc-sr-only").text
    end


    test "selection: :app leaves the choice to the app's controller" do
      group = fragment(view.lc_toggle_group(label: "Side", selection: :app, value: "front") do
        view.lc_toggle_group_item("Front", value: "front") + view.lc_toggle_group_item("Back", value: "back")
      end).at_css("[data-slot=toggle-group]")
      items = group.css("[data-slot=toggle-group-item]")

      assert_nil group["data-controller"]
      assert_nil group["data-action"]
      assert_nil group["data-lc-selected"]
      assert_equal %w[true false], items.map { it["aria-checked"] }
      assert_equal [ nil, nil ], items.map { it["data-lc-selection-target"] }
      assert_raises(ArgumentError) { view.lc_toggle_group(label: "Side", selection: :app, name: "side") { "" } }
    end
  end
end
