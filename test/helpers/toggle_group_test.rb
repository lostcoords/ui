require "test_helper"

module Lostcoords::Ui
  class ToggleGroupTest < HelperTest
    test "a nav toggle group renders links and marks the current one" do
      nav = fragment(view.lc_toggle_group(label: "Period", as: :nav) do
        view.safe_join([ view.lc_toggle_group_item("Month", href: "/m", current: true), view.lc_toggle_group_item("Year", href: "/y") ])
      end).at_css("nav")
      assert_equal "Period", nav["aria-label"]
      assert_nil nav["role"]
      assert_nil nav["data-controller"]
      assert_equal [ "true", nil ], nav.css("a").map { it["aria-current"] }
      assert_raises(ArgumentError) { view.lc_toggle_group(label: "Period", as: :nav, name: "period") { "" } }
      assert_raises(ArgumentError) { view.lc_toggle_group(label: "Period", as: :nav) { view.lc_toggle_group_item("Month", value: "m") } }
      assert_raises(ArgumentError) { view.lc_toggle_group(label: "Period", as: :section) { "" } }
    end

    test "a named toggle group wraps native radios and checks the group's value" do
      group = fragment(view.lc_toggle_group(label: "Mode", name: :mode, value: "up", class: "w-full") do
        view.safe_join([ view.lc_toggle_group_item("Sign in", value: "in"), view.lc_toggle_group_item("Sign up", value: "up", input: { class: "peer" }), view.lc_toggle_group_item("SSO", value: "sso", disabled: true) ])
      end).at_css("div")
      assert_equal "radiogroup", group["role"]
      assert_nil group["data-controller"]
      assert_includes group["class"].split, "w-full"
      radios = group.css("label > input[type=radio]")
      assert_equal %w[mode mode mode], radios.map { it["name"] }
      assert_equal [ false, true, false ], radios.map { it.key?("checked") }
      assert_equal %w[sr-only peer], radios[1]["class"].split
      assert radios[2].key?("disabled")
      assert_nil group.css("label")[2]["disabled"]
      assert_raises(ArgumentError) { view.lc_toggle_group(label: "Mode", name: :mode) { view.lc_toggle_group_item("In", value: "in", selected: true) } }
      assert_raises(ArgumentError) { view.lc_toggle_group(label: "Mode", name: :mode) { view.lc_toggle_group_item("In", href: "/in") } }
    end

    test "items outside a group, and after a nested group, render as buttons" do
      assert fragment(view.lc_toggle_group_item("Solo", value: "solo")).at_css("button[role=radio]")
      html = view.lc_toggle_group(label: "Outer") do
        view.safe_join([ view.lc_toggle_group(label: "Inner", as: :nav) { view.lc_toggle_group_item("A", href: "/a") }, view.lc_toggle_group_item("B", value: "b") ])
      end
      assert fragment(html).at_css("button[role=radio][data-value=b]")
      assert_raises(ArgumentError) { view.lc_toggle_group_item("Link", href: "/") }
    end

    test "toggle group items take an icon, alone or above their label" do
      nav = fragment(view.lc_toggle_group(label: "View", as: :nav) do
        view.safe_join([ view.lc_toggle_group_item("List", href: "/", current: true, icon: "list-bullet", icon_only: true), view.lc_toggle_group_item("Calendar", href: "/c", icon: "calendar-days") ])
      end)
      list, calendar = nav.css("a")
      assert_equal "List", list.at_css(".sr-only").text
      assert_equal "true", list["data-icon-only"]
      assert_includes list["class"].split, "aspect-square"
      assert_equal "Calendar", calendar.text.strip
      assert_equal "true", calendar.at_css("svg")["aria-hidden"]
      assert_raises(ArgumentError) { view.lc_toggle_group_item(value: "x", icon: "list-bullet", icon_only: true) { "X" } }

      stacked = fragment(view.lc_toggle_group(label: "Access", name: "access", value: "open", layout: :stacked) { view.lc_toggle_group_item("Open", value: "open", icon: "globe-alt") })
      assert_includes stacked.at_css("label")["class"].split, "flex-col"
      adaptive = fragment(view.lc_toggle_group(label: "Split", layout: :adaptive) { view.lc_toggle_group_item("Equal", value: "equal") })
      assert_includes adaptive.at_css("[role=radiogroup]")["class"].split, "w-full"
      assert_includes adaptive.at_css("button")["class"].split, "@max-sm/lc-toggle:flex-col"
      assert_not_includes adaptive.at_css("button")["class"].split, "flex-col"
      assert_raises(ArgumentError) { view.lc_toggle_group(label: "Split", layout: :grid) { "" } }
      assert_raises(ArgumentError) { view.lc_toggle_group(label: "Split", variant: :pills, layout: :stacked) { "" } }
    end

    test "a scrolling toggle group keeps its items whole and fades its edges" do
      group = fragment(view.lc_toggle_group(label: "Range", as: :nav, scroll: true) { view.lc_toggle_group_item("All", href: "/") }).at_css("nav")
      assert_includes group["class"].split, "overflow-x-auto"
      assert_includes group["class"].split, "lc-scroll-fade-x"
      assert_includes group["class"].split, "*:shrink-0"
    end

    test "pills scroll in one row, always or only inside a narrow container" do
      always = fragment(view.lc_toggle_group(label: "Category", name: "category", variant: :pills, scroll: true) { view.lc_toggle_group_item("Food", value: "food") }).at_css("[role=radiogroup]")["class"].split
      assert_includes always, "flex-nowrap"
      assert_includes always, "overflow-x-auto"
      assert_includes always, "lc-scroll-fade-x"
      assert_not_includes always, "flex-wrap"

      narrow = fragment(view.lc_toggle_group(label: "Category", name: "category", variant: :pills, scroll: :narrow) { view.lc_toggle_group_item("Food", value: "food") }).at_css("[role=radiogroup]")["class"].split
      assert_includes narrow, "flex-wrap"
      assert_includes narrow, "@max-md:flex-nowrap"
      assert_includes narrow, "@max-md:overflow-x-auto"
      assert_includes narrow, "lc-scroll-fade-x"

      assert_raises(ArgumentError) { view.lc_toggle_group(label: "Range", scroll: :narrow) { "" } }
      assert_raises(ArgumentError) { view.lc_toggle_group(label: "Category", variant: :pills, scroll: :wide) { "" } }
    end

    test "a pills toggle group wraps toggle pills and accepts an empty value" do
      html = fragment(view.lc_toggle_group(label: "Category", name: "category", value: "", variant: :pills) do
        view.safe_join([ view.lc_toggle_group_item("Leave unchanged", value: ""), view.lc_toggle_group_item("Food", value: "food") ])
      end)
      group = html.at_css("[role=radiogroup]")
      assert_includes group["class"].split, "flex-wrap"
      assert_not_includes group["class"].split, "bg-track"
      assert html.css("label").all? { it["class"].split.include?("rounded-pill") }
      assert_equal [ "", "food" ], html.css("input").map { it["value"] }
      assert html.at_css("input[value='']").key?("checked")

      buttons = fragment(view.lc_toggle_group(label: "Size", variant: :pills) { view.lc_toggle_group_item("S", value: "s", selected: true) })
      assert_equal "true", buttons.at_css("button[role=radio]")["aria-checked"]
      assert_includes buttons.at_css("button")["class"].split, "rounded-pill"
      small = fragment(view.lc_toggle_group(label: "Size", variant: :pills, size: :sm) { view.lc_toggle_group_item("S", value: "s") })
      assert_equal view.lc_toggle_class(size: :sm), small.at_css("button")["class"]
      assert_raises(ArgumentError) { view.lc_toggle_group(label: "Size", size: :sm) { "" } }
      assert_raises(ArgumentError) { view.lc_toggle_group(label: "Size", variant: :cards) { "" } }
      assert_raises(ArgumentError) { view.lc_toggle_group(label: "Size") { view.lc_toggle_group_item { "S" } } }
    end

    test "selection groups own their state without submitting forms" do
      html = view.lc_toggle_group(label: "Period", value: "month", data: { controller: "analytics" }) do
        view.safe_join([ view.lc_toggle_group_item("Month", value: "month", selected: true), view.lc_toggle_group_item("Year", value: "year") ])
      end
      group = fragment(html)
      assert_equal "lc-selection analytics", group.at_css("[role=radiogroup]")["data-controller"]
      assert_equal "month", group.at_css("[role=radiogroup]")["data-lc-selection-value-value"]
      assert_equal [ "button", "button" ], group.css("button").map { |button| button["type"] }
      assert_equal [ "true", "false" ], group.css("button[role=radio]").map { |button| button["aria-checked"] }
    end
  end
end
