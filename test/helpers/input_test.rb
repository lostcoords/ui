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

    test "sizes, types and variants are strict, and wrapper_attributes: says what replaced it" do
      assert_raises(ArgumentError) { view.lc_input(size: :xl) }
      assert_raises(ArgumentError) { view.lc_input(type: :checkbox) }
      assert_raises(ArgumentError) { view.lc_input(variant: :ghost) }
      assert_match(/wrapper_attributes: was removed in 0\.24\.0; class: and the span's other attributes go on lc_input itself/, assert_raises(ArgumentError) { view.lc_input(wrapper_attributes: {}) }.message)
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

    test "an icon, leading: or trailing: makes the field a span around the input, which class: places" do
      html = fragment(view.lc_input(name: "amount", numeric: :decimal, size: :sm, leading: "¥", trailing: view.tag.button("Clear", type: "button"), id: "amount", required: true,
        aria: { label: "Amount" }, class: "max-w-40", data: { role: "box" }, input_attributes: { class: "tabular-nums", data: { role: "field" } }))
      group = html.at_css("span[data-slot=input-group]")
      input = group.at_css("input#amount")

      assert_equal %w[lc-input-group lc-input-group--outline lc-input-group--sm max-w-40], group["class"].split
      assert_equal %w[box field], [ group["data-role"], input["data-role"] ]
      assert_equal [ "tabular-nums", "amount", "Amount", "decimal" ], [ input["class"], input["name"], input["aria-label"], input["inputmode"] ]
      assert input.key?("required")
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

    test "a date or time field writes a Date or Time the way its type reads it, min: and max: too" do
      date = fragment(view.lc_input(type: :date, value: Date.new(2026, 12, 10), min: Date.new(2026, 1, 1), max: "2026-12-31")).at_css("input")
      assert_equal %w[date 2026-12-10 2026-01-01 2026-12-31], [ date["type"], date["value"], date["min"], date["max"] ]

      time = Time.utc(2026, 12, 10, 9, 30)
      assert_equal "09:30", fragment(view.lc_input(type: :time, value: time)).at_css("input")["value"]
      assert_equal "2026-12-10T09:30", fragment(view.lc_input(type: :"datetime-local", value: time)).at_css("input")["value"]
      assert_equal "2026-12", fragment(view.lc_input(type: :month, value: time)).at_css("input")["value"]
      assert_equal "2026-W50", fragment(view.lc_input(type: :week, value: time)).at_css("input")["value"]
      assert_nil fragment(view.lc_input(type: :date)).at_css("input")["min"]
    end

    test "char_count: wraps the field in a counter span that describes it, and class: moves to the span" do
      root = fragment(view.lc_input(name: "title", id: "title", maxlength: 40, class: "w-40", aria: { describedby: "title-hint" }, char_count: true)).at_css("span.lc-char-count")
      input = root.at_css("input")

      assert_equal [ "lc-char-count", "char-count", "w-40" ], [ root["data-controller"], root["data-slot"], root["class"].split.last ]
      assert_equal [ "title-hint title-count", "input", "40" ], [ input["aria-describedby"], input["data-lc-char-count-target"], input["maxlength"] ]
      assert_equal [ "title-count", "output" ], [ root.at_css("output")["id"], root.at_css("output")["data-lc-char-count-target"] ]
      assert_includes input["class"], "lc-input"
      assert_nil fragment(view.lc_input(name: "title")).at_css(".lc-char-count")
    end

    test "char_count: writes the count on the server where the value is known, as the browser counts it" do
      count = ->(**options) { fragment(view.lc_input(name: "title", char_count: true, **options)).at_css("output").text }

      assert_equal "5 / 40", count.(value: "Hello", maxlength: 40)
      assert_equal "0", count.()
      assert_equal "3", count.(value: "a😀")
      assert_equal "3", count.(value: "a\r\nb")
      assert_raises(ArgumentError) { view.lc_input(type: :date, name: "d", format: :long, char_count: true) }
    end

    test "focus_on_load: marks the input for helpers/autofocus, and :initial says so" do
      assert_equal "", fragment(view.lc_input(name: "q", focus_on_load: true)).at_css("input")["data-lc-autofocus"]
      assert_equal "initial", fragment(view.lc_input(name: "q", focus_on_load: :initial)).at_css("input")["data-lc-autofocus"]
      assert_nil fragment(view.lc_input(name: "q")).at_css("input")["data-lc-autofocus"]
      assert_nil fragment(view.lc_input(name: "q", focus_on_load: true)).at_css("input")["autofocus"]
      assert_raises(ArgumentError) { view.lc_input(name: "q", focus_on_load: "yes") }
    end

    test "format: writes the value out under the field, which it describes" do
      I18n.with_locale(:ja) do
        root = fragment(view.lc_input(type: :date, name: "due", id: "due", value: "2026-12-10", format: :long, aria: { describedby: "due-hint" })).at_css("span.lc-input-format")
        input = root.at_css("input")
        output = root.at_css("output")

        assert_equal "lc-date-format", root["data-controller"]
        assert_equal %w[date long ja], %w[type style locale].map { |name| root["data-lc-date-format-#{name}-value"] }
        assert_equal [ "due-format", "output" ], [ output["id"], output["data-lc-date-format-target"] ]
        assert_equal "due-hint due-format", input["aria-describedby"]
        assert_equal "input", input["data-lc-date-format-target"]
        assert_includes input["class"].split, "lc-input"
      end
      placed = fragment(view.lc_input(type: :date, name: "due", format: :long, class: "w-40", hidden: true, input_attributes: { data: { role: "field" } })).at_css("span.lc-input-format")
      assert_equal [ %w[lc-input-format w-40], true ], [ placed["class"].split, placed.key?("hidden") ]
      assert_equal [ "field", false ], placed.at_css("input").then { [ it["data-role"], it["class"].split.include?("w-40") ] }
      assert_raises(ArgumentError) { view.lc_input(type: :text, format: :long) }
      assert_raises(ArgumentError) { view.lc_input(type: :date, format: :huge) }
    end

    test "the form builder's date fields take format:" do
      html = fragment(view.lc_form_with(scope: :project, url: "/projects") { |form| form.date_field(:due_on, value: Date.new(2026, 12, 10), format: :medium) })
      input = html.at_css("span.lc-input-format input[type=date]")

      assert_equal "2026-12-10", input["value"]
      assert_equal html.at_css("output")["id"], input["aria-describedby"]
    end
  end
end
