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
      assert_equal "Error: Name can't be blank", html.at_css("[data-slot=field-error]").text
      assert_equal "Name", html.at_css("label[for=docs_project_name]").text
      assert_includes html.at_css("form")["class"].split, "lc-form"
    end

    test "while a request only validates, only the fields the person changed show their errors" do
      project = DocsProject.new(name: "", email: "nope").tap(&:validate)
      html = ->(headers) do
        controller = ApplicationController.new
        controller.request = ActionDispatch::TestRequest.create(headers)
        fragment(controller.view_context.lc_form_with(model: project, url: "/projects") do |f|
          f.error_summary + f.field(:name) + f.field(:email, as: :email_field)
        end)
      end

      touched = html.("HTTP_X_LC_VALIDATE" => "docs_project%5Bemail%5D", "HTTP_X_LC_TOUCHED" => "")
      assert_nil touched.at_css("#docs_project_name")["aria-invalid"]
      assert_equal "true", touched.at_css("#docs_project_email")["aria-invalid"]
      assert_equal [ "Error: Email is not an email address" ], touched.css("[data-slot=field-error]").map(&:text)
      assert_equal [ "Email is not an email address" ], touched.css("[data-slot=error-summary-list] li").map(&:text)

      # An error of the whole record belongs to no field: the summary keeps it.
      project.errors.add(:base, "The plan is full")
      assert_includes html.("HTTP_X_LC_VALIDATE" => "docs_project%5Bemail%5D").css("[data-slot=error-summary-list] li").map(&:text), "The plan is full"

      both = html.("HTTP_X_LC_VALIDATE" => "docs_project%5Bemail%5D", "HTTP_X_LC_TOUCHED" => "docs_project%5Bname%5D docs_project%5Bemail%5D")
      assert_equal 2, both.css("[data-slot=field-error]").size

      submitted = html.({})
      assert_equal 2, submitted.css("[data-slot=field-error]").size
    end

    test "a field in a namespaced form names its control once" do
      html = fragment(view.lc_form_with(model: DocsProject.new, url: "/projects", namespace: "second") do |f|
        f.field(:name) + f.field(:public, as: :select, choices: %w[yes no])
      end)

      assert_equal %w[second_docs_project_name second_docs_project_public], html.css("input[type=text], select").map { it["id"] }
      assert_equal %w[second_docs_project_name second_docs_project_public], html.css("label").map { it["for"] }
    end

    test "form_with's own options reach form_with and none becomes an attribute of the form" do
      builder = Class.new(Lostcoords::Ui::FormBuilder) { def probe = "built" }
      options = {
        model: DocsProject.new, scope: :entry, url: "/projects", format: :json, method: :patch, local: true, skip_enforcing_utf8: false,
        authenticity_token: "token", namespace: "second", multipart: true, skip_default_ids: false, index: 4, builder:,
        allow_method_names_outside_object: false
      }
      html = fragment(view.lc_form_with(**options) { |f| view.safe_join([ f.probe, f.text_field(:name) ]) })
      form = html.at_css("form")

      assert_equal %w[accept-charset action class enctype method], form.attributes.keys.sort
      assert_equal [ "/projects", "multipart/form-data" ], [ form["action"], form["enctype"] ]
      assert_equal %w[patch ✓], %w[_method utf8].map { html.at_css("input[name=#{it}]")["value"] }
      assert_equal [ "built", "entry[4][name]", "second_entry_4_name" ], [ form.text.strip, html.at_css("input[type=text]")["name"], html.at_css("input[type=text]")["id"] ]
      assert_nil fragment(view.lc_form_with(url: "/projects", enforce_utf8: false) { "" }).at_css("input[name=utf8]")
      error = assert_raises(ArgumentError) { view.lc_form_with(url: "/projects", builder: ActionView::Helpers::FormBuilder) { "" } }
      assert_equal "builder: takes Lostcoords::Ui::FormBuilder or a subclass of it", error.message
    end

    test "hidden_field track: true marks the value a custom control writes, and keeps Rails' own otherwise" do
      html = form(DocsProject.new(name: "Atlas")) do |f|
        view.safe_join([ f.hidden_field(:name, track: true), f.hidden_field(:email, track: true, value: "a@example.com", data: { x: "1" }), f.hidden_field(:owner_id, track: true), f.hidden_field(:public) ])
      end

      assert_equal [ '["Atlas"]', '["a@example.com"]', "[]", nil ], %w[name email owner_id public].map { html.at_css("input[name='docs_project[#{it}]'][type=hidden]")["data-lc-value"] }
      assert_equal [ "Atlas", "a@example.com", "1" ], [ html.at_css("#docs_project_name")["value"], html.at_css("#docs_project_email")["value"], html.at_css("#docs_project_email")["data-x"] ]
      assert_nil html.at_css("[track]")
    end

    test "valid attributes are not marked invalid" do
      html = form { |f| f.field(:email, as: :email_field) }
      input = html.at_css("input[type=email]")

      assert_nil input["aria-invalid"]
      assert_equal "team@example.com", input["value"]
      assert_equal "email", input["autocomplete"]
      assert_nil html.at_css("[data-slot=field-error]")
    end

    test "a field's id goes to the control, the label, the hint and the error" do
      html = form { |f| f.field(:name, id: "custom", hint: "Shown to members") }

      assert_equal "custom", html.at_css("input")["id"]
      assert_equal "custom", html.at_css("label")["for"]
      assert_equal "custom-hint custom-error", html.at_css("input")["aria-describedby"]
      assert html.at_css("#custom-hint") && html.at_css("#custom-error")
    end

    test "a field is required or optional, and its label follows helpers.label" do
      html = form { |f| view.safe_join([ f.field(:name, required: true), f.field(:email, optional: true) ]) }
      assert html.at_css("#docs_project_name").key?("required")
      assert_equal "Email (optional)", html.at_css("label[for=docs_project_email]").text

      I18n.backend.store_translations(:en, helpers: { label: { docs_project: { email: "Work email" } } })
      assert_equal "Work email", form { |f| f.field(:email) }.at_css("label").text
    ensure
      I18n.backend.reload!
    end

    test "inputs take the kit's options, which never reach the HTML" do
      html = form { |f| view.safe_join([ f.search_field(:name, variant: :filled, icon: "magnifying-glass", size: :sm), f.text_field(:email, input_attributes: { size: 20 }), f.text_field(:name, numeric: :decimal, trailing: "kg", class: "w-40") ]) }
      search, sized, weight = html.css("input")

      assert_equal %w[lc-input-group lc-input-group--filled lc-input-group--sm], html.at_css("span[data-slot=input-group]")["class"].split
      assert_equal [ nil, nil, nil ], %w[variant icon size].map { |name| search[name] }
      assert_equal "true", search["aria-invalid"]
      assert_equal "20", sized["size"]
      assert_equal %w[lc-input lc-input--outline lc-input--md], sized["class"].split
      assert_equal %w[decimal kg], [ weight["inputmode"], weight.ancestors("span").first.at_css("[data-slot=input-trailing]").text ]
      assert_nil weight["numeric"]
      assert_equal [ "lc-input-group lc-input-group--outline lc-input-group--md w-40", nil ], [ weight.ancestors("span").first["class"], weight["class"] ]
      assert_match(/the HTML size attribute goes in input_attributes: \{ size: 20 \}/, assert_raises(ArgumentError) { form { |f| f.text_field(:email, size: 20) } }.message)
      assert_match(/wrapper_attributes: was removed in 0\.24\.0/, assert_raises(ArgumentError) { form { |f| f.text_field(:email, wrapper_attributes: {}) } }.message)
    end

    test "both spellings of the textarea and checkbox helpers render the kit's controls" do
      focused = form { |f| view.safe_join([ f.text_field(:name, focus_on_load: true), f.text_area(:email, focus_on_load: :initial) ]) }
      assert_equal [ "", "initial" ], focused.css("[data-lc-autofocus]").map { |control| control["data-lc-autofocus"] }
      assert_nil focused.at_css("[focus_on_load], [focus-on-load]")

      counted = form { |f| view.safe_join([ f.text_area(:name, char_count: true, maxlength: 80), f.text_field(:email, char_count: true) ]) }
      assert_equal 2, counted.css("span.lc-char-count").size
      assert_equal [ "textarea", "input" ], counted.css("span.lc-char-count [data-slot=textarea], span.lc-char-count [data-slot=input]").map(&:name)
      assert_nil counted.at_css("[char_count], [char-count]")
      assert_equal [ "#{DocsProject.invalid_example.name.to_s.length} / 80", DocsProject.invalid_example.email.to_s.length.to_s ], counted.css("output").map(&:text)
      assert_equal %w[docs_project_name-count docs_project_email-count], counted.css("span.lc-char-count [data-slot=textarea], span.lc-char-count [data-slot=input]").map { |control| control["aria-describedby"] }

      # A counter counts what a person sees as one character, as the script does: an emoji or 𠮷 is one.
      emoji = form { |f| f.text_field(:name, char_count: true, value: "𠮷野家👨‍👩‍👧🙂", maxlength: 20) }
      assert_equal [ "5 / 20" ], emoji.css("output").map(&:text)

      html = form { |f| view.safe_join([ f.text_area(:name, autogrow: true), f.textarea(:email), f.check_box(:public), f.checkbox(:public, role: "switch") ]) }
      first, second = html.css("textarea")
      box, switch = html.css("input[type=checkbox]")

      assert_equal %w[lc-textarea lc-textarea--autogrow], first["class"].split
      assert_equal "true", first["aria-invalid"]
      assert_nil first["autogrow"]
      assert_equal "lc-textarea", second["class"]
      assert_equal %w[lc-checkbox checkbox-input], [ box["class"], box["data-slot"] ]
      assert_equal %w[lc-switch switch-input], [ switch["class"], switch["data-slot"] ]
    end

    test "every select helper is wrapped, sized and marked invalid" do
      html = form do |f|
        view.safe_join([
          f.select(:name, %w[One Two], { include_blank: true }, { size: :sm, class: "w-40", input_attributes: { class: "tabular-nums" } }),
          f.collection_select(:name, [ %w[1 One] ], :first, :last),
          f.time_zone_select(:name),
          f.weekday_select(:name)
        ])
      end
      wrappers = html.css("span[data-slot=select-wrapper]")

      assert_equal 4, wrappers.size
      assert_equal %w[lc-select lc-select--sm w-40], wrappers.first["class"].split
      assert_equal %w[tabular-nums select true], wrappers.first.at_css("select").then { |select| [ select["class"], select["data-slot"], select["aria-invalid"] ] }
      assert_equal [ "", "One", "Two" ], wrappers.first.css("option").map { |option| option["value"] }
      assert_equal %w[true] * 4, wrappers.map { |wrapper| wrapper.at_css("select")["aria-invalid"] }
    end

    test "date selects sit in a group, and file, range and color fields carry a slot" do
      html = form { |f| view.safe_join([ f.date_select(:name), f.file_field(:name), f.range_field(:email), f.color_field(:email) ]) }

      assert_equal 3, html.css("span.lc-select-group select").size
      assert_equal %w[file-drop-field true], html.at_css("input[type=file]").then { |input| [ input["data-slot"], input["aria-invalid"] ] }
      assert_equal "range-field", html.at_css("input[type=range]")["data-slot"]
      assert_equal "color-field", html.at_css("input[type=color]")["data-slot"]
    end

    test "switches and choices are named by their label and described by the hint and the error" do
      project = DocsProject.invalid_example.tap { |p| p.errors.add(:public, "must be on") }
      html = form(project) { |f| f.switch(:public, hint: "Anyone can view") }
      label = html.at_css("label[data-slot=switch]")
      switch = label.at_css("input[role=switch]")

      assert_equal %w[lc-switch switch-input], [ switch["class"], switch["data-slot"] ]
      assert_equal "docs_project_public-label", switch["aria-labelledby"]
      assert_equal "docs_project_public-hint docs_project_public-error", switch["aria-describedby"]
      assert_equal "true", switch["aria-invalid"]
      assert_equal "Public", label.at_css("#docs_project_public-label").text
      assert_equal "Error: Public must be on", label.at_css("#docs_project_public-error").text
      assert_equal "0", html.at_css("input[type=hidden][name='docs_project[public]']")["value"]

      choice = form { |f| f.choice(:public, label: "Make public", id: "public_choice", class: "col-span-2", input_attributes: { data: { role: "box" } }) }.at_css("label[data-slot=checkbox]")
      assert_equal %w[lc-choice col-span-2], choice["class"].split
      assert_equal %w[public_choice lc-checkbox box], choice.at_css("input[type=checkbox]").then { |input| [ input["id"], input["class"], input["data-role"] ] }
      assert_equal "Make public", choice.at_css("[data-slot=choice-label]").text
    end

    test "the collection helpers render one kit choice per item" do
      html = form { |f| view.safe_join([ f.collection_check_boxes(:name, [ %w[a Alpha], %w[b Beta] ], :first, :last), f.collection_radio_buttons(:email, [ %w[x Ex] ], :first, :last) ]) }
      boxes = html.css("label[data-slot=checkbox]")

      assert_equal %w[Alpha Beta], boxes.map { |label| label.at_css("[data-slot=choice-label]").text }
      assert_equal %w[lc-checkbox lc-checkbox], boxes.map { |label| label.at_css("input[type=checkbox]")["class"] }
      assert_equal boxes.first.at_css("[data-slot=choice-label]")["id"], boxes.first.at_css("input[type=checkbox]")["aria-labelledby"]
      assert_equal "true", boxes.first.at_css("input[type=checkbox]")["aria-invalid"]
      assert_equal "lc-radio", html.at_css("label[data-slot=radio] input[type=radio]")["class"]
    end

    test "an error summary lists the model's errors and links each to its control" do
      project = DocsProject.invalid_example.tap { |p| p.errors.add(:base, "The form expired") }
      summary = form(project) { |f| f.error_summary }.at_css("[data-slot=error-summary]")

      assert_equal "There is a problem", summary.at_css("[data-slot=alert-title]")&.text&.strip
      assert_equal [ "Name can't be blank", "The form expired" ], summary.css("li").map(&:text)
      assert_equal "#docs_project_name", summary.at_css("li a")["href"]
      assert_nil form(DocsProject.new(name: "Ok")) { |f| f.error_summary.to_s }.at_css("[data-slot=error-summary]")
    end

    test "custom field blocks receive control attributes" do
      html = form { |f| f.field(:name) { |control| f.text_area(:name, **control.to_hash.except(:id)) } }
      assert_equal "true", html.at_css("textarea")["aria-invalid"]
    end

    test "select fields take choices and keep the field's aria wiring" do
      html = form { |f| f.field(:name, as: :select, choices: %w[One Two], include_blank: true, aria: { label: "Project name" }) }
      select = html.at_css("span.lc-select select#docs_project_name")

      assert_equal [ "", "One", "Two" ], select.css("option").map { |option| option["value"] }
      assert_equal "true", select["aria-invalid"]
      assert_equal "docs_project_name-error", select["aria-describedby"]
      assert_equal "Project name", select["aria-label"]
    end

    test "combobox takes its id, name and value from the model, and form.field wires its label and errors" do
      project = DocsProject.new(name: "Sam").tap { |p| p.errors.add(:name, "is taken") }
      html = form(project) { |f| f.combobox(:name, choices: %w[Alex Sam], label: "Name") }
      input = html.at_css("input[role=combobox]")

      assert_equal "docs_project_name", input["id"]
      assert_equal "Sam", input["value"]
      assert_equal "true", input["aria-invalid"]
      assert_equal "docs_project[name]", html.at_css("select")["name"]
      assert_equal "Sam", html.at_css("input[type=hidden][name='docs_project[name]']")["value"]

      field = form(project) { |f| f.field(:name, as: :combobox, choices: %w[Alex Sam]) }
      input = field.at_css("input[role=combobox]")
      assert_equal "docs_project_name-error", input["aria-describedby"]
      assert_equal "docs_project_name-label", field.at_css("[role=listbox]")["aria-labelledby"]
      assert_nil input["aria-label"]

      remote = form(project) { |f| f.field(:name, as: :combobox, src: "/names", value: %w[Sam sam]) }
      assert_equal "docs_project[name]", remote.at_css("input[role=combobox]")["name"]
      assert_equal "sam", remote.at_css("input[type=hidden][name='docs_project[name]']")["value"]
    end

    class Review
      include ActiveModel::Model
      include ActiveModel::Attributes
      attribute :stars
      attribute :tags
      def self.model_name = ActiveModel::Name.new(self, nil, "Review")
    end

    def review(**attributes) = Review.new(**attributes)

    test "rating is the attribute's stars, named and checked from the model, with its errors" do
      model = review(stars: 4)
      model.errors.add(:stars, "is too low")
      html = fragment(view.lc_form_with(model: model, url: "/reviews") { |f| f.rating(:stars, clearable: true, hint: "Be kind") })
      fieldset = html.at_css("fieldset[data-slot=rating]")

      assert_equal "Stars", fieldset.at_css("legend").text
      assert_equal "review_stars", fieldset["id"]
      assert_equal %w[review[stars]], fieldset.css("input[type=radio]").map { |radio| radio["name"] }.uniq
      assert_equal "4", fieldset.at_css("input[checked]")["value"]
      assert_equal "true", fieldset["data-invalid"]
      assert_equal "review_stars-hint review_stars-error", fieldset["aria-describedby"]
      assert_equal "Error: Stars is too low", html.at_css("[data-slot=field-error]").text
      assert_equal "Your rating", fragment(view.lc_form_with(model: review, url: "/reviews") { |f| f.rating(:stars, label: "Your rating") }).at_css("legend").text
    end

    test "tag_input takes its id, name and tags from the model, and form.field wires its label and errors" do
      model = review(tags: %w[Quiet Wi-Fi])
      html = fragment(view.lc_form_with(model: model, url: "/reviews") { |f| f.tag_input(:tags, max: 5, aria: { label: "Tags" }) })

      assert_equal "review_tags", html.at_css("input[data-slot=tag-input-field]")["id"]
      assert_equal [ "review[tags][]" ], html.css("[data-slot=tag-input-tags] input").map { |input| input["name"] }.uniq
      assert_equal %w[Quiet Wi-Fi], html.css("[data-slot=tag-input-tags] [data-slot=tag-input-text]").map(&:text)
      assert_equal "Quiet, Wi-Fi", html.at_css("[data-slot=tag-input-fallback]")["value"]

      listed = review(tags: "Terrace, Open late")
      listed.errors.add(:tags, "are too many")
      field = fragment(view.lc_form_with(model: listed, url: "/reviews") { |f| f.field(:tags, as: :tag_input) })
      input = field.at_css("input[data-slot=tag-input-field]")
      assert_equal [ "Terrace", "Open late" ], field.css("[data-slot=tag-input-tags] [data-slot=tag-input-text]").map(&:text)
      assert_equal [ "true", "review_tags-error" ], [ input["aria-invalid"], input["aria-describedby"] ]
      assert_equal "Tags", field.at_css("label[for=review_tags]").text
      assert_equal "Error: Tags are too many", field.at_css("[data-slot=field-error]").text
      assert_empty fragment(view.lc_form_with(model: review, url: "/reviews") { |f| f.tag_input(:tags, aria: { label: "Tags" }) }).css("[data-slot=tag-input-tags] > li")
    end

    test "no Rails internals are patched: other builders keep the error wrapper as it is" do
      html = fragment(view.form_with(model: DocsProject.invalid_example, url: "/projects") { |f| f.text_field(:name) })
      assert html.at_css(".field_with_errors input#docs_project_name")
      assert form { |f| f.text_field(:name) }.at_css("form.lc-form .field_with_errors input.lc-input")
    end

    test "nested fields_for builders render the kit's controls" do
      html = form { |f| f.fields_for(:owner, DocsProject.invalid_example) { |owner| owner.text_field(:name, size: :sm) } }
      input = html.at_css("input[name='docs_project[owner][name]']")

      assert_equal %w[lc-input lc-input--outline lc-input--sm], input["class"].split
      assert_equal "input", input["data-slot"]
    end

    test "a file drop takes the zone's options with the zone's defaults, and the rest go to the input" do
      html = form { |f| f.file_drop(:name, title: "Add a receipt", accept: ".pdf") }

      assert_equal "Add a receipt", html.at_css("[data-slot=file-drop-title]").text
      assert html.at_css("[data-slot=file-drop] svg"), "the zone's own default icon"
      assert_equal [ ".pdf", "lc-sr-only" ], %w[accept class].map { |name| html.at_css("input[type=file]")[name] }
      assert_equal "missing keyword: :title", assert_raises(ArgumentError) { form { |f| f.file_drop(:name) } }.message
    end

    test "file_field with limits wires the input to check and shrink, and without them stays bare Rails" do
      input = form { |f| f.file_field(:name, max_edge: 2048, max_bytes: 5_000_000, class: "x") }.at_css("input[type=file]")

      assert_equal "lc-file-drop", input["data-controller"]
      assert_equal %w[2048 5000000], %w[max-edge max-bytes].map { input["data-lc-file-drop-#{_1}"] }
      assert_nil input["max_edge"]
      assert_nil form { |f| f.file_field(:name) }.at_css("input[type=file]")["data-controller"]
    end

    test "compact fields shrink the label and the control" do
      html = form { |f| f.field(:email, as: :email_field, size: :sm) }

      assert_includes html.at_css("[data-slot=field]")["class"].split, "lc-field--sm"
      assert_includes html.at_css("label")["class"].split, "lc-label--sm"
      assert_includes html.at_css("input")["class"].split, "lc-input--sm"
    end

    test "submit and button take the button's variant, tone, size and block" do
      submit = form { |f| f.submit("Save", block: true, class: "mt-2") }.at_css("input[type=submit]")
      assert_equal %w[lc-button lc-button--primary lc-button--md lc-button--block mt-2], submit["class"].split
      assert_equal %w[Save button], [ submit["value"], submit["data-slot"] ]
      assert_nil submit["block"]

      html = form do |f|
        view.safe_join([
          f.button("Remove", type: :submit, variant: :ghost, tone: :destructive, size: :sm, name: "remove", value: "1"),
          f.button(type: :submit, variant: :secondary) { view.tag.strong("Add") }
        ])
      end
      remove, add = html.css("button")
      assert_equal %w[lc-button lc-button--ghost lc-button--destructive lc-button--sm], remove["class"].split
      assert_equal [ "Remove", "remove", "1", nil ], [ remove.text, remove["name"], remove["value"], remove["variant"] ]
      assert_equal "Add", add.at_css("strong").text
      assert_includes add["class"].split, "lc-button--secondary"
    end

    test "radio_button draws the radio and marks it invalid with the attribute's errors" do
      html = form { |f| view.safe_join([ f.radio_button(:name, "one", data: { test: "radio" }), f.radio_button(:email, "team@example.com") ]) }
      invalid, valid = html.css("input[type=radio]")

      assert_equal [ "docs_project[name]", "one" ], [ invalid["name"], invalid["value"] ]
      assert_equal %w[radio-input radio lc-radio true], [ invalid["data-slot"], invalid["data-test"], invalid["class"], invalid["aria-invalid"] ]
      assert_nil valid["aria-invalid"]
      assert valid.key?("checked")
    end

    test "label takes options as its second argument and a block" do
      html = form do |f|
        view.safe_join([ f.label(:email, class: "truncate", data: { test: "label" }) { view.tag.em("Work email") }, f.label(:email, "Email address"), f.label(:email) ])
      end
      block, text, default = html.css("label")

      assert_equal "docs_project_email", block["for"]
      assert_equal %w[lc-label truncate], block["class"].split
      assert_equal %w[label field-label], [ block["data-test"], block["data-slot"] ]
      assert_equal "Work email", block.at_css("em").text
      assert_equal [ "Email address", "Email" ], [ text.text, default.text ]
    end
  end
end
