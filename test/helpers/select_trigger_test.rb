require "test_helper"

module Lostcoords::Ui
  class SelectTriggerTest < HelperTest
    test "inside a field with its id, the field's label names it" do
      html = render('<%= lc_field(label: "Currency", id: "currency") do |field| %><%= lc_select_trigger("EUR", popup: :dialog, variant: :field, **field) %><% end %>')
      button = html.at_css("button")

      assert_equal "currency-label currency-value", button["aria-labelledby"]
      assert_equal "EUR", html.at_css("#currency-value").text
      assert_nil button.at_css("[data-slot=select-trigger-label]")
      assert_raises(ActionView::Template::Error) { view.render(inline: '<%= lc_field(label: "Currency", id: "currency") do |field| %><%= lc_select_trigger("EUR", label: "Currency", popup: :dialog, **field) %><% end %>') }
    end

    test "text: sets the value at the subheading size" do
      trigger = ->(**options) { fragment(view.lc_select_trigger("Expense", label: "Mode", popup: :menu, **options)).at_css("button") }

      assert_includes trigger.(text: :subheading)["class"].split, "lc-select-trigger--subheading"
      refute_includes trigger.()["class"].split.join, "subheading"
    end
  end
end
