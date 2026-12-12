require "test_helper"

module Lostcoords::Ui
  class StepperTest < HelperTest
    def stepper(**options)
      fragment(view.lc_stepper(label: "Progress", **options) do |stepper|
        view.safe_join([ stepper.step("Cart", href: "/cart"), stepper.step("Shipping", value: "ship"), stepper.step("Payment") ])
      end)
    end

    test "a stepper is an ordered list: the steps before step: are done, step: is aria-current=step" do
      list = stepper(step: 1).at_css("ol.lc-stepper[data-slot=stepper]")
      steps = list.css("> li[data-slot=stepper-step]")

      assert_equal "Progress", list["aria-label"]
      assert_equal %w[done current upcoming], steps.map { |step| step["data-state"] }
      assert_equal [ nil, "step", nil ], steps.map { |step| step.at_css("[data-slot=stepper-link]")["aria-current"] }
      assert_equal "/cart", steps[0].at_css("a[data-slot=stepper-link]")["href"]
      assert_equal "span", steps[1].at_css("[data-slot=stepper-link]").name
      assert_equal %w[1 2 3], list.css("[data-slot=stepper-number]").map(&:text)
      assert_equal "true", steps[0].at_css("[data-slot=stepper-marker]")["aria-hidden"]
      assert_equal "Cart (completed)", steps[0].at_css("a").text.delete_prefix("1").strip
    end

    test "step: is an index, value: a step's value or its title" do
      assert_equal "current", stepper(value: "ship").css("li")[1]["data-state"]
      assert_equal "current", stepper(value: "Payment").css("li")[2]["data-state"]
      assert_equal "current", stepper(step: 0).css("li")[0]["data-state"]
      assert_equal "value: \"Review\" is not a step", assert_raises(ArgumentError) { stepper(value: "Review") }.message
      assert_equal "step: 3 is not a step", assert_raises(ArgumentError) { stepper(step: 3) }.message
      assert_raises(ArgumentError) { stepper(step: "ship") }
      assert_raises(ArgumentError) { stepper(step: 0, value: "ship") }
      assert_raises(ArgumentError) { stepper }
      assert_raises(ArgumentError) { view.lc_stepper(label: "Progress", step: 0) }
      assert_raises(ArgumentError) { view.lc_stepper(step: 0) { |s| s.step("A") } }
      assert_match(/current: was removed in 0\.24\.0; use step: for its index, or value:/, assert_raises(ArgumentError) { stepper(current: 1) }.message)
    end

    def form_steps(**options)
      fragment(view.lc_form_steps(id: "signup", label: "Sign-up progress", **options) do |steps|
        view.safe_join([
          steps.step("Account", hint: "Your login") { view.lc_input(name: "email", required: true) },
          steps.step("Profile") { view.lc_input(name: "name") },
          steps.step("Confirm") { "Check it" }
        ])
      end)
    end

    test "form steps are fieldsets under a stepper whose links name them, the one shown marked current" do
      html = form_steps(submit: "Create account")
      root = html.at_css("div#signup.lc-form-steps[data-controller=lc-form-steps]")
      fieldsets = root.css("> fieldset[data-slot=form-steps-step]")

      assert_includes root["data-action"], "invalid->lc-form-steps#reveal:capture"
      assert_equal %w[signup-1 signup-2 signup-3], fieldsets.map { |fieldset| fieldset["id"] }
      assert_equal [ "true", nil, nil ], fieldsets.map { |fieldset| fieldset["data-current"] }
      assert_equal %w[Account Profile Confirm], fieldsets.map { |fieldset| fieldset.at_css("> legend").text }
      assert_equal "signup-1-hint", fieldsets[0]["aria-describedby"]
      assert_equal %w[#signup-1 #signup-2 #signup-3], root.css("ol.lc-stepper a[data-slot=stepper-link]").map { |link| link["href"] }
      assert_equal fieldsets[0].at_css("> legend").next_element["data-slot"], "field-description"
      assert_equal "Sign-up progress", root.at_css("ol.lc-stepper")["aria-label"]
      assert_equal %w[current upcoming upcoming], root.css("ol.lc-stepper > li").map { |step| step["data-state"] }
      assert_nil root["data-lc-form-steps-current-value"]
    end

    test "step: marks the step the form opens on current" do
      fieldsets = form_steps(step: 1).css("fieldset")

      assert_equal [ nil, "true", nil ], fieldsets.map { |fieldset| fieldset["data-current"] }
    end

    test "label: names a step in the stepper while the title stays its legend; ready_if: and a fieldset's skip_if: are marked" do
      html = fragment(view.lc_form_steps(id: "place", label: "Place") do |steps|
        view.safe_join([
          steps.step("Which place do you mean?", label: "Place", ready_if: "#found") { view.lc_input(name: "q") },
          steps.step("Details") { view.lc_fieldset(legend: "Kind", skip_if: "#listed:checked") { "x" } }
        ])
      end)

      assert_equal [ "Place", "Details" ], html.css("ol.lc-stepper [data-slot=stepper-title]").map(&:text)
      assert_equal [ "Which place do you mean?", "Details" ], html.css("> fieldset > legend, fieldset[data-slot=form-steps-step] > legend").map(&:text)
      assert_equal [ "#found", nil ], html.css("fieldset[data-slot=form-steps-step]").map { |step| step["data-lc-ready-if"] }
      assert_equal "#listed:checked", html.at_css("#place-2 fieldset")["data-lc-skip-if"]
    end

    test "Back and Next wait hidden for the controller; the last step's submit works without it" do
      fieldsets = form_steps(submit: "Create account").css("fieldset")
      nav = fieldsets.map { |fieldset| fieldset.at_css("[data-slot=form-steps-nav]") }

      assert_equal [ "hidden", "hidden", nil ], nav.map { |row| row["hidden"] }
      assert_nil fieldsets[0].at_css("[data-slot=form-steps-back]")
      assert_equal %w[Back Next], fieldsets[1].css("button[type=button]").map(&:text)
      assert fieldsets[1].css("button[type=button]").all? { |button| button.key?("hidden") }
      assert_nil fieldsets[2].at_css("[data-slot=form-steps-next]")
      assert_equal "Create account", fieldsets[2].at_css("button[type=submit][data-slot=form-steps-submit]").text
      assert_equal "hidden", form_steps.css("fieldset").last.at_css("[data-slot=form-steps-nav]")["hidden"]
    end

    test "step: opens a later step, and the labels translate" do
      html = I18n.with_locale(:ja) { form_steps(step: 1) }

      assert_equal "1", html.at_css(".lc-form-steps")["data-lc-form-steps-current-value"]
      assert_equal %w[done current upcoming], html.css("ol.lc-stepper > li").map { |step| step["data-state"] }
      assert_equal %w[戻る 次へ], html.css("#signup-2 button").map(&:text)
      assert_raises(ArgumentError) { form_steps(step: 3) }
      assert_raises(ArgumentError) { form_steps(step: "1") }
      assert_equal "current: was removed in 0.24.0; use step:, the index of the step it opens on", assert_raises(ArgumentError) { form_steps(current: 1) }.message
      assert_raises(ArgumentError) { view.lc_form_steps(id: "x", label: "Steps") { "" } }
    end

    test "skip_if: marks its step, and steps.echo names the field it shows" do
      html = fragment(view.lc_form_steps(id: "order", label: "Order") do |steps|
        view.safe_join([
          steps.step("Delivery") { view.lc_input(name: "pickup") },
          steps.step("Address", skip_if: "#pickup:checked") { view.lc_input(name: "address") },
          steps.step("Gift", disabled: true) { view.lc_input(name: "gift") },
          steps.step("Confirm") { steps.echo("address", blank: "None", class: "font-medium") }
        ])
      end)

      assert_equal [ nil, "#pickup:checked", nil, nil ], html.css("fieldset").map { |step| step["data-lc-skip-if"] }
      assert_equal [ false, false, true, false ], html.css("fieldset").map { |step| step.key?("disabled") }
      echo = html.at_css("#order-4 span[data-slot=form-steps-echo]")
      assert_equal [ "address", "None", nil, "font-medium", "" ], [ echo["data-lc-echo"], echo["data-lc-echo-blank"], echo["data-lc-echo-filled"], echo["class"], echo.text ]
      assert_raises(ArgumentError) do
        view.lc_form_steps(id: "x", label: "Steps") { |steps| steps.step("Only", skip_if: "#never") }
      end
    end
  end
end
