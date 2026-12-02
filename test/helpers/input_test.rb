require "test_helper"

module Lostcoords::Ui
  class InputTest < HelperTest
    test "an input keeps its type, name, value and attributes" do
      input = fragment(view.lc_input(name: "q", value: "a<b", type: :search, size: :lg, placeholder: "Search", class: "max-w-xs", aria: { label: "Search" })).at_css("input")

      assert_equal %w[search q a<b Search], [ input["type"], input["name"], input["value"], input["placeholder"] ]
      assert_equal %w[lc-input lc-input--outline lc-input--lg max-w-xs], input["class"].split
      assert_equal "input", input["data-slot"]
      assert_equal "Search", input["aria-label"]
    end

    test "sizes, types and variants are strict, and plain: says what replaced it" do
      assert_raises(ArgumentError) { view.lc_input(size: :xl) }
      assert_raises(ArgumentError) { view.lc_input(type: :checkbox) }
      assert_raises(ArgumentError) { view.lc_input(variant: :ghost) }
      assert_equal "plain: was removed in 0.18.0; use variant: :plain", assert_raises(ArgumentError) { view.lc_input(plain: true) }.message
      assert_equal %w[lc-input lc-input--plain], fragment(view.lc_input(variant: :plain)).at_css("input")["class"].split
    end

    test "each type brings what the keyboard and autofill need, and a caller can override it" do
      email = fragment(view.lc_input(type: :email)).at_css("input")
      assert_equal %w[email none false email], [ email["type"], email["autocapitalize"], email["spellcheck"], email["autocomplete"] ]
      assert_equal "tel", fragment(view.lc_input(type: :tel)).at_css("input")["autocomplete"]
      assert_equal "none", fragment(view.lc_input(type: :url)).at_css("input")["autocapitalize"]
      assert_equal "work email", fragment(view.lc_input(type: :email, autocomplete: "work email")).at_css("input")["autocomplete"]

      otp = fragment(view.lc_input(type: :otp, name: "code")).at_css("input")
      assert_equal %w[text numeric one-time-code], [ otp["type"], otp["inputmode"], otp["autocomplete"] ]
      assert_includes otp["class"].split, "lc-input--otp"
    end

    test "numeric: types a number as text with the digit keyboard" do
      integer = fragment(view.lc_input(name: "people", numeric: :integer)).at_css("input")
      decimal = fragment(view.lc_input(name: "amount", numeric: :decimal)).at_css("input")

      assert_equal %w[text numeric [0-9]* off], [ integer["type"], integer["inputmode"], integer["pattern"], integer["autocomplete"] ]
      assert_equal %w[text decimal], [ decimal["type"], decimal["inputmode"] ]
      assert_raises(ArgumentError) { view.lc_input(numeric: :float) }
      assert_raises(ArgumentError) { view.lc_input(type: :number, numeric: :integer) }
    end

    test "an icon, leading: or trailing: makes the field a span around the input" do
      html = fragment(view.lc_input(name: "amount", numeric: :decimal, size: :sm, leading: "¥", trailing: view.tag.button("Clear", type: "button"), id: "amount", class: "tabular-nums", wrapper_attributes: { class: "max-w-40" }))
      group = html.at_css("span[data-slot=input-group]")
      input = group.at_css("input#amount")

      assert_equal %w[lc-input-group lc-input-group--outline lc-input-group--sm max-w-40], group["class"].split
      assert_equal "tabular-nums", input["class"]
      assert_equal %w[input-leading input input-trailing], group.element_children.map { |child| child["data-slot"] }
      assert_equal "¥", group.at_css("[data-slot=input-leading]").text
      assert_equal "Clear", group.at_css("[data-slot=input-trailing] button").text

      search = fragment(view.lc_input(type: :search, variant: :filled, icon: "magnifying-glass")).at_css("span")
      assert_equal %w[lc-input-group lc-input-group--filled lc-input-group--md], search["class"].split
      assert_equal "true", search.at_css("[data-slot=input-leading] svg")["aria-hidden"]
    end

    test "hidden: moves to the span, and a plain input can't hold an adornment" do
      group = fragment(view.lc_input(name: "q", icon: "magnifying-glass", hidden: true)).at_css("span[data-slot=input-group]")

      assert group.key?("hidden")
      refute group.at_css("input").key?("hidden")
      assert_raises(ArgumentError) { view.lc_input(variant: :plain, icon: "magnifying-glass") }
      assert_raises(ArgumentError) { view.lc_input(icon: "magnifying-glass", leading: "¥") }
    end
  end
end
