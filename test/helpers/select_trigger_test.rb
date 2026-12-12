require "test_helper"

module Lostcoords::Ui
  class SelectTriggerTest < HelperTest
    test "it shows a value, names what it is and declares what it opens" do
      button = fragment(view.lc_select_trigger("EUR", label: "Currency", popup: :menu, icon: "banknotes")).at_css("button")

      assert_equal "button", button["type"]
      assert_equal "select-trigger", button["data-slot"]
      assert_equal %w[lc-select-trigger lc-select-trigger--filled lc-select-trigger--md], button["class"].split
      assert_equal "menu", button["aria-haspopup"]
      assert_equal "false", button["aria-expanded"]
      assert_equal "Currency:", button.at_css("[data-slot=select-trigger-label]").text.strip
      assert_equal "lc-sr-only", button.at_css("[data-slot=select-trigger-label]")["class"]
      assert_equal "EUR", button.at_css("[data-slot=select-trigger-value]").text
      assert_equal %w[inline-start inline-end], button.css("svg").map { |icon| icon["data-icon"] }
      assert_nil button["aria-label"]
    end

    test "a dialog trigger has no expanded state, and a block renders its own value" do
      button = render('<%= lc_select_trigger(label: "Country", popup: :dialog, variant: :ghost, size: :sm, block: true) do %><b>JP</b> Japan<% end %>').at_css("button")

      assert_equal "dialog", button["aria-haspopup"]
      assert_nil button["aria-expanded"]
      assert_equal "JP", button.at_css("[data-slot=select-trigger-content] b").text
      assert_equal %w[lc-select-trigger lc-select-trigger--ghost lc-select-trigger--sm lc-select-trigger--block], button["class"].split
    end

    test "selected: marks a chosen filter" do
      assert_equal "true", fragment(view.lc_select_trigger("Food", label: "Category", popup: :menu, selected: true)).at_css("button")["data-selected"]
      assert_nil fragment(view.lc_select_trigger("All", label: "Category", popup: :menu)).at_css("button")["data-selected"]
      assert_raises(ArgumentError) { view.lc_select_trigger("Food", label: "Category", popup: :menu, variant: :field, selected: true) }
      assert_equal "active: was removed in 0.24.0; use selected:", assert_raises(ArgumentError) { view.lc_select_trigger("Food", label: "Category", popup: :menu, active: true) }.message
    end

    test "inside a field with its id, the field's label names it" do
      html = render('<%= lc_field(label: "Currency", id: "currency") do |field| %><%= lc_select_trigger("EUR", popup: :dialog, variant: :field, **field) %><% end %>')
      button = html.at_css("button")

      assert_equal "currency-label currency-value", button["aria-labelledby"]
      assert_equal "EUR", html.at_css("#currency-value").text
      assert_nil button.at_css("[data-slot=select-trigger-label]")
      assert_raises(ActionView::Template::Error) { view.render(inline: '<%= lc_field(label: "Currency", id: "currency") do |field| %><%= lc_select_trigger("EUR", label: "Currency", popup: :dialog, **field) %><% end %>') }
    end

    test "it rejects what a select trigger can't be" do
      assert_raises(ArgumentError) { view.lc_select_trigger("EUR", popup: :menu) }
      assert_raises(ArgumentError) { view.lc_select_trigger(label: "Currency", popup: :menu) }
      assert_raises(ArgumentError) { view.lc_select_trigger("EUR", label: "Currency", popup: :menu) { "EUR" } }
      assert_raises(ArgumentError) { view.lc_select_trigger("EUR", label: "Currency", popup: :listbox) }
      assert_raises(ArgumentError) { view.lc_select_trigger("EUR", label: "Currency", popup: :menu, aria: { pressed: true }) }
      assert_raises(ArgumentError) { view.lc_select_trigger("EUR", label: "Currency", popup: :menu, aria: { label: "Currency" }) }
      assert_raises(ArgumentError) { view.lc_select_trigger("EUR", label: "Currency", popup: :menu, aria: { haspopup: "dialog" }) }
    end


    test "text: sets the value at the subheading size" do
      trigger = ->(**options) { fragment(view.lc_select_trigger("Expense", label: "Mode", popup: :menu, **options)).at_css("button") }

      assert_includes trigger.(text: :subheading)["class"].split, "lc-select-trigger--subheading"
      refute_includes trigger.()["class"].split.join, "subheading"
    end
  end
end
