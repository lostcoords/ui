require "test_helper"

module Lostcoords::Ui
  class ChoiceTest < HelperTest
    test "a checkbox is named by its label's text and described by its hint and error" do
      label = fragment(view.lc_checkbox("Email me", name: "notify", hint: "At most once a week", error: "Pick one", checked: true)).at_css("label[data-slot=checkbox]")
      input = label.at_css("input[type=checkbox]")

      assert_equal "lc-choice", label["class"]
      assert_equal %w[lc-checkbox checkbox-input notify 1], [ input["class"], input["data-slot"], input["name"], input["value"] ]
      assert input.key?("checked")
      assert_equal "notify_1-label", input["aria-labelledby"]
      assert_equal "notify_1-hint notify_1-error", input["aria-describedby"]
      assert_equal "true", input["aria-invalid"]
      assert_equal "Email me", label.at_css("span#notify_1-label[data-slot=choice-label]").text
      assert_equal "At most once a week", label.at_css("#notify_1-hint[data-slot=field-description]").text
      assert_equal "Error: Pick one", label.at_css("#notify_1-error[data-slot=field-error]").text
      assert_equal "0", label.at_css("input[type=hidden][name=notify]")["value"]
    end

    test "an id: names the parts, and unchecked_value: nil drops the hidden input" do
      label = fragment(view.lc_checkbox("Remember me", name: "remember", id: "remember", unchecked_value: nil, hint: "On this device")).at_css("label")

      assert_equal %w[remember remember-label remember-hint], label.at_css("input").then { |input| [ input["id"], input["aria-labelledby"], input["aria-describedby"] ] }
      assert_nil label.at_css("input[type=hidden]")
    end

    test "a bare switch is the input alone, with its attributes and unchecked field, for a row that is the label" do
      html = fragment(view.lc_switch(nil, bare: true, name: "alerts", checked: true, class: "ms-auto", data: { role: "row" }))

      assert_nil html.at_css("label")
      input = html.at_css("input[type=checkbox]")
      assert_equal [ "switch", "lc-switch ms-auto", "switch-input", "row", "alerts" ], [ input["role"], input["class"], input["data-slot"], input["data-role"], input["name"] ]
      assert input.key?("checked")
      assert_equal "0", html.at_css("input[type=hidden][name=alerts]")["value"]
      assert_raises(ArgumentError) { view.lc_switch("Alerts", bare: true, name: "alerts") }
      assert_raises(ArgumentError) { view.lc_switch(nil, bare: true, name: "alerts", hint: "x") }
    end

    test "a round checkbox, a radio and a switch are native inputs with the kit's class" do
      round = fragment(view.lc_checkbox("Alex", name: "members[]", value: "alex", shape: :round)).at_css("input[type=checkbox]")
      radio = fragment(view.lc_radio("Monthly", name: "billing", value: "monthly", checked: true)).at_css("label[data-slot=radio] input[type=radio]")
      switch = fragment(view.lc_switch("Public", name: "public", disabled: true)).at_css("label[data-slot=switch]")

      assert_equal %w[lc-checkbox lc-checkbox--round], round["class"].split
      assert_equal %w[lc-radio billing monthly], [ radio["class"], radio["name"], radio["value"] ]
      assert radio.key?("checked")
      assert_equal %w[switch lc-switch], switch.at_css("input[type=checkbox]").then { |input| [ input["role"], input["class"] ] }
      assert switch.css("input").all? { |input| input.key?("disabled") }
      assert_raises(ArgumentError) { view.lc_checkbox("Alex", shape: :star) }
    end

    test "a card choice is a tile whose block sits under the label" do
      label = render('<%= lc_radio("Dark", name: "theme", value: "dark", variant: :card) do %><img alt="" src="/dark.png"><% end %>').at_css("label")

      assert_equal %w[lc-choice lc-choice--card], label["class"].split
      assert label.at_css("[data-slot=choice-body] > [data-slot=choice-content] img")
      assert_equal "theme_dark-label", label.at_css("input")["aria-labelledby"]
      assert_equal "card: was removed in 0.24.0; use variant: :card", assert_raises(ArgumentError) { view.lc_checkbox("Dark", name: "theme", card: true) }.message
    end

    test "class: places the label, and the input takes its own attributes, id:, aria: and input_attributes:" do
      label = fragment(view.lc_switch("Public", name: "public", id: "public", class: "col-span-2", data: { role: "row" }, disabled: true, form: "settings",
        aria: { describedby: "public-note" }, input_attributes: { data: { action: "change->settings#save" } })).at_css("label")
      input = label.at_css("input[type=checkbox]")

      assert_equal [ %w[lc-choice col-span-2], "row" ], [ label["class"].split, label["data-role"] ]
      assert_equal %w[public settings change->settings#save], [ input["id"], input["form"], input["data-action"] ]
      assert_equal "public-note", input["aria-describedby"]
      assert input.key?("disabled")
      assert_nil label["data-action"]
    end

    test "a checkbox with no label is a hit area around the box and needs a name" do
      label = fragment(view.lc_checkbox(nil, name: "ids[]", value: "7", unchecked_value: nil, aria: { label: "Select Ada" })).at_css("label")

      assert_equal %w[lc-choice lc-choice--bare], label["class"].split
      assert_equal "Select Ada", label.at_css("input")["aria-label"]
      assert_nil label.at_css("[data-slot=choice-body]")
      assert_nil label.at_css("input")["aria-labelledby"]
      assert_raises(ArgumentError) { view.lc_checkbox(nil, name: "ids[]") }
    end

    test "a choice group is a fieldset that stacks its choices and connects a hint" do
      html = render('<%= lc_choice_group(legend: "Notify me", id: "notify", hint: "Pick any") do %><%= lc_checkbox "Email", name: "email" %><%= lc_checkbox "Push", name: "push" %><% end %>')
      group = html.at_css("fieldset[data-slot=choice-group]")

      assert_equal "notify-hint", group["aria-describedby"]
      assert_equal "choice-group-legend", group.at_css("legend")["data-slot"]
      assert_equal 2, group.css("[data-slot=choice-group-items] > label").size
    end
  end
end
