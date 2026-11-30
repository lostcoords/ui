require "test_helper"

module Lostcoords::Ui
  class FormBuilderTest < HelperTest
    def form(project = DocsProject.invalid_example, &block)
      fragment(view.lc_form_with(model: project, url: "/projects", &block))
    end

    test "fields read the model's errors and connect them to the control" do
      html = form { |f| f.field(:name, hint: "Shown to members") }
      input = html.at_css("input#docs_project_name")
      assert_equal "docs_project[name]", input["name"]
      assert_equal "true", input["aria-invalid"]
      assert_equal "docs_project_name-hint docs_project_name-error", input["aria-describedby"]
      assert_equal "Name can't be blank", html.at_css("[data-slot=field-error]").text
      assert_equal "Name", html.at_css("label[for=docs_project_name]").text
      assert_nil html.at_css(".field_with_errors"), "the field shows its own error"
    end

    test "valid attributes are not marked invalid" do
      html = form { |f| f.field(:email, as: :email_field) }
      input = html.at_css("input[type=email]")
      assert_nil input["aria-invalid"]
      assert_equal "team@example.com", input["value"]
      assert_nil html.at_css("[data-slot=field-error]")
    end

    test "controls use library classes and symbol sizes" do
      html = form { |f| view.safe_join([ f.text_field(:name, size: :sm), f.text_field(:email, size: 20), f.submit("Save", variant: :secondary) ]) }
      small, sized = html.css("input[type=text], input[type=email]")
      assert_includes small["class"].split, "h-control-sm"
      assert_nil small["size"]
      assert_equal "20", sized["size"]
      assert_includes sized["class"].split, "h-control-md"
      submit = html.at_css("input[type=submit]")
      assert_equal "Save", submit["value"]
    end

    test "switches render a labelled checkbox with an unchecked value" do
      html = form { |f| f.switch(:public, hint: "Anyone can view") }
      switch = html.at_css("input[role=switch][type=checkbox]")
      assert_equal "docs_project[public]", switch["name"]
      assert switch["checked"]
      assert_equal "0", html.at_css("input[type=hidden][name='docs_project[public]']")["value"]
      assert_equal "docs_project_public", html.at_css("label[data-slot=switch]")["for"]
    end

    test "custom field blocks receive control attributes" do
      html = form { |f| f.field(:name) { |control| f.text_area(:name, **control.to_hash.except(:id)) } }
      assert_equal "true", html.at_css("textarea")["aria-invalid"]
    end

    test "select fields take choices and keep the field's aria wiring" do
      html = form { |f| f.field(:name, as: :select, choices: %w[One Two], include_blank: true, aria: { label: "Project name" }) }
      select = html.at_css("select#docs_project_name")
      assert_equal [ "", "One", "Two" ], select.css("option").map { |option| option["value"] }
      assert_equal "true", select["aria-invalid"]
      assert_equal "docs_project_name-error", select["aria-describedby"]
      assert_equal "Project name", select["aria-label"]
    end

    test "switches and choices match the standalone helpers and show their errors" do
      project = DocsProject.invalid_example.tap { |p| p.errors.add(:public, "must be on") }
      html = form(project) { |f| view.safe_join([ f.switch(:public), f.choice(:public, id: "public_choice") ]) }
      switch = html.at_css("input[role=switch]")
      assert_equal view.lc_switch_class.split.sort, switch["class"].split.sort
      assert_equal "switch-input", switch["data-slot"]
      assert_equal "docs_project_public-error", switch["aria-describedby"]
      assert_equal "Public must be on", html.at_css("#docs_project_public-error").text
      assert_nil html.at_css(".field_with_errors"), "no block wrapper inside the inline choice label"
      assert_includes html.at_css("#public_choice")["class"].split, "lc-checkbox"
    end

    test "other form builders keep Rails' error wrapper" do
      html = fragment(view.form_with(model: DocsProject.invalid_example, url: "/projects") { |f| f.text_field(:name) })
      assert html.at_css(".field_with_errors input#docs_project_name")
    end

    test "nested fields_for builders render library controls" do
      html = form { |f| f.fields_for(:owner, DocsProject.invalid_example) { |owner| owner.text_field(:name, size: :sm) } }
      input = html.at_css("input[name='docs_project[owner][name]']")
      assert_includes input["class"].split, "h-control-sm"
      assert_equal "input", input["data-slot"]
    end

    test "compact fields shrink the label and the control" do
      html = form { |f| f.field(:email, as: :email_field, size: :sm) }
      assert_includes html.at_css("[data-slot=field]")["class"].split, "gap-tight"
      assert_includes html.at_css("label")["class"].split, "text-caption"
      assert_includes html.at_css("input")["class"].split, "h-control-sm"
    end

    test "check boxes with the switch role draw as switches" do
      switch = form { |f| f.check_box(:public, role: "switch") }.at_css("input[type=checkbox]")
      assert_equal "switch-input", switch["data-slot"]
      assert_includes switch["class"].split, "lc-switch"
      refute_includes switch["class"].split, "lc-checkbox"
    end

    test "submit buttons carry the button slots" do
      button = form { |f| f.submit("Save", variant: :secondary) }.at_css("input[type=submit]")
      assert_equal [ "button", "secondary", "md" ], %w[data-slot data-variant data-size].map { |name| button[name] }
    end

    test "submit and button take the button's tone, size and block options" do
      submit = form { |f| f.submit("Save", block: true, class: "mt-2") }.at_css("input[type=submit]")
      assert_equal view.lc_button_class(block: true, extra: "mt-2"), submit["class"]

      html = form do |f|
        view.safe_join([
          f.button("Remove", type: :submit, variant: :ghost, tone: :destructive, size: :sm, name: "remove", value: "1"),
          f.button(type: :submit, variant: :secondary) { view.tag.strong("Add") }
        ])
      end
      remove, add = html.css("button")
      assert_equal view.lc_button_class(variant: :ghost, tone: :destructive, size: :sm), remove["class"]
      assert_equal [ "Remove", "remove", "1", "sm" ], [ remove.text, remove["name"], remove["value"], remove["data-size"] ]
      assert_equal "Add", add.at_css("strong").text
      assert_equal [ "submit", "secondary" ], [ add["type"], add["data-variant"] ]
    end

    test "radio_button styles the radio and marks it invalid with the attribute's errors" do
      html = form { |f| view.safe_join([ f.radio_button(:name, "one", data: { test: "radio" }), f.radio_button(:email, "team@example.com") ]) }
      invalid, valid = html.css("input[type=radio]")
      assert_equal [ "docs_project[name]", "one" ], [ invalid["name"], invalid["value"] ]
      assert_equal "radio-input", invalid["data-slot"]
      assert_equal "radio", invalid["data-test"]
      assert_includes invalid["class"].split, "lc-radio"
      assert_equal "true", invalid["aria-invalid"]
      assert_nil html.at_css(".field_with_errors input[type=radio]"), "the radio is not wrapped"
      assert_nil valid["aria-invalid"]
      assert valid.key?("checked")
    end

    test "label takes options as its second argument and a block" do
      html = form do |f|
        view.safe_join([ f.label(:email, class: "sr-only", data: { test: "label" }) { view.tag.em("Work email") }, f.label(:email, "Email address"), f.label(:email) ])
      end
      block, text, default = html.css("label")
      assert_equal "docs_project_email", block["for"]
      assert_equal "Work email", block.at_css("em").text
      assert_equal "label", block["data-test"]
      assert_equal view.lc_field_label_class(extra: "sr-only"), block["class"]
      assert_includes block["class"].split, "sr-only"
      assert_equal "Email address", text.text
      assert_equal view.lc_field_label_class, text["class"]
      assert_equal "Email", default.text
    end
  end
end
