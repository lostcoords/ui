require "test_helper"

module Lostcoords::Ui
  class ChoiceTest < HelperTest
    test "checkboxes, radios and switches" do
      html = fragment(view.lc_switch("Public", name: "public", checked: true, hint: "Visible"))
      assert_equal "0", html.at_css("input[type=hidden][name=public]")["value"]
      switch = html.at_css("input[role=switch]")
      assert switch["checked"]
      assert_includes switch["class"].split, "lc-switch"
      assert_includes html.at_css("label").text, "Visible"

      checkbox = fragment(view.lc_checkbox("Email me", name: "notify", unchecked_value: nil))
      assert_nil checkbox.at_css("input[type=hidden]")
      assert_equal "Email me", checkbox.at_css("label").text

      bare = fragment(view.lc_checkbox(nil, name: "rows[]", value: "a", unchecked_value: nil, form: "bulk", aria: { label: "Select lunch" }))
      assert_nil bare.at_css("label")
      assert_equal [ "bulk", "Select lunch" ], %w[form aria-label].map { |name| bare.at_css("input.lc-checkbox")[name] }
      assert_raises(ArgumentError) { view.lc_checkbox(nil, name: "rows[]") }

      radio = fragment(view.lc_choice_group(legend: "Plan", error: "Pick one") { view.lc_radio("Free", name: "plan", value: "free") })
      assert_equal "Plan", radio.at_css("fieldset legend").text
      assert_equal "true", radio.at_css("fieldset")["aria-invalid"]
      assert radio.at_css("input[type=radio][name=plan][value=free]")
    end

    test "a radio card marks its label and shows its block" do
      card = fragment(view.lc_radio("Team", name: "plan", value: "team", card: true) { "Preview" })
      label = card.at_css("label")
      assert_equal "true", label["data-card"]
      assert_includes label["class"].split, "has-checked:border-primary"
      assert_includes label.text, "Preview"
    end

    test "choice groups carry their slots and connect a hint" do
      choices = fragment(view.lc_choice_group(legend: "Plan", id: "plan", hint: "Change later") { view.lc_radio("Free", name: "plan", value: "free") })
      assert_equal "choice-group", choices.at_css("fieldset")["data-slot"]
      assert_equal "choice-group-legend", choices.at_css("legend")["data-slot"]
      assert_equal "plan-hint", choices.at_css("fieldset")["aria-describedby"]
      assert choices.at_css("fieldset > div.flex-col input[type=radio]")
    end

    test "a round checkbox is a native checkbox with the round class and keeps its name and value" do
      html = fragment(view.lc_checkbox("Ana", name: "split[]", value: "ana", checked: true, unchecked_value: nil, shape: :round))
      input = html.at_css("input[type=checkbox]")
      assert_equal %w[split[] ana], [ input["name"], input["value"] ]
      assert input.key?("checked")
      assert_nil input["role"]
      assert_includes input["class"].split, "lc-checkbox"
      assert_includes input["class"].split, "lc-checkbox-round"
      assert_equal "Ana", html.at_css("label").text

      square = fragment(view.lc_checkbox("Ana", name: "split[]")).at_css("input[type=checkbox]")
      assert_not_includes square["class"].split, "lc-checkbox-round"
    end

    test "lc_checkbox rejects an unknown shape" do
      assert_raises(ArgumentError) { view.lc_checkbox("Ana", name: "split[]", shape: :diamond) }
      assert_raises(ArgumentError) { view.lc_checkbox_class(shape: :diamond) }
    end
  end
end
