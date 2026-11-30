require "test_helper"

module Lostcoords::Ui
  class InputTest < HelperTest
    test "an input with an icon wraps the field and keeps attributes on the input" do
      group = fragment(view.lc_input(type: :search, icon: "magnifying-glass", class: "rounded-full", aria: { label: "Search" })).at_css("[data-slot=input-group]")
      assert_equal "true", group.at_css("svg")["aria-hidden"]
      input = group.at_css("input")
      assert_equal "Search", input["aria-label"]
      assert_includes input["class"].split, "ps-10"
      assert_includes input["class"].split, "rounded-full"
      assert_raises(ArgumentError) { view.lc_input(icon: "magnifying-glass", plain: true) }
    end

    test "inputs preserve their type, name, value and attributes" do
      input = fragment(view.lc_input(name: "project[name]", value: "One & two", type: "email", required: true, data: { test: "input" }))
      assert_equal "email", input.at_css("input")["type"]
      assert_equal "project[name]", input.at_css("input")["name"]
      assert_equal "One & two", input.at_css("input")["value"]
      assert input.at_css("input[required][data-test=input]")
    end

    test "inputs reject unsupported sizes and types" do
      assert_raises(ArgumentError) { view.lc_input(size: :tiny) }
      assert_raises(ArgumentError) { view.lc_input(type: :unsupported) }
      assert_raises(ArgumentError) { view.lc_input(type: :checkbox) }
    end

    test "a filled input is a pill with no edge and keeps type, size and aria" do
      input = fragment(view.lc_input(type: :search, name: "q", variant: :filled, size: :sm, aria: { label: "Search" })).at_css("input")
      assert_equal %w[search q Search], [ input["type"], input["name"], input["aria-label"] ]
      assert_equal "filled", input["data-variant"]
      classes = input["class"].split
      assert_includes classes, "rounded-pill"
      assert_includes classes, "border-transparent"
      assert_includes classes, "h-control-sm"
      assert_not_includes classes, "border-input"
      assert_not_includes classes, "rounded-xl"
      assert_nil fragment(view.lc_input(name: "q")).at_css("input")["data-variant"]
    end

    test "lc_input rejects an unknown variant" do
      assert_raises(ArgumentError) { view.lc_input(variant: :ghost) }
      assert_raises(ArgumentError) { view.lc_input_class(variant: :ghost) }
      assert_raises(ArgumentError) { view.lc_input(variant: :filled, plain: true) }
    end
  end
end
