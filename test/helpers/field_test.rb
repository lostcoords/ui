require "test_helper"

module Lostcoords::Ui
  class FieldTest < HelperTest
    test "a field labels its control and connects the hint and the errors" do
      html = render('<%= lc_field(label: "Name", id: "name", hint: "Shown to members", error: [ "is too short", "", "is taken" ], class: "max-w-sm") do |field| %><%= lc_input name: "name", **field %><% end %>')
      field = html.at_css("div[data-slot=field]")
      input = field.at_css("input#name")

      assert_equal %w[lc-field max-w-sm], field["class"].split
      assert_equal "true", field["data-invalid"]
      assert_equal %w[name-label name lc-label], field.at_css("label").then { |label| [ label["id"], label["for"], label["class"] ] }
      assert_equal "name-hint name-error", input["aria-describedby"]
      assert_equal "true", input["aria-invalid"]
      assert_equal "Shown to members", field.at_css("p#name-hint[data-slot=field-description]").text
    end

    test "an error is not an alert of its own and starts with a hidden prefix" do
      error = render('<%= lc_field(label: "Name", id: "name", error: [ "is too short", "is taken" ]) do |field| %><%= lc_input **field %><% end %>').at_css("p#name-error")

      assert_nil error["role"]
      assert_equal "Error: ", error.at_css(".lc-sr-only").text
      assert_equal "Error: is too shortis taken", error.text
      assert_equal 1, error.css("br").size
      assert_equal "エラー：", I18n.with_locale(:ja) { fragment(view.lc_field(label: "名前", id: "n", error: "必須です") { "" }).at_css(".lc-sr-only").text }
    end

    test "a valid field marks nothing" do
      html = render('<%= lc_field(label: "Name", id: "name") do |field| %><%= lc_input **field %><% end %>')

      assert_nil html.at_css("[data-slot=field]")["data-invalid"]
      assert_nil html.at_css("input")["aria-invalid"]
      assert_nil html.at_css("input")["aria-describedby"]
      assert_nil html.at_css("[data-slot=field-error]")
    end

    test "required: marks the control and optional: says so after the label" do
      required = render('<%= lc_field(label: "Name", id: "name", required: true) do |field| %><%= lc_input **field %><% end %>').at_css("input")
      assert required.key?("required")
      assert_equal "true", required["aria-required"]

      optional = render('<%= lc_field(label: "Company", id: "company", optional: true, size: :sm) do |field| %><%= lc_input **field %><% end %>')
      assert_equal "Company (optional)", optional.at_css("label").text
      assert_equal "(optional)", optional.at_css("label > [data-slot=field-optional]").text
      assert_equal %w[lc-label lc-label--sm], optional.at_css("label")["class"].split
      assert_equal %w[lc-field lc-field--sm], optional.at_css("[data-slot=field]")["class"].split
      refute optional.at_css("input").key?("required")
      assert_raises(ArgumentError) { view.lc_field(label: "Name", id: "name", required: true, optional: true) { "" } }
    end

    test "a field needs a label and an id" do
      assert_raises(ArgumentError) { view.lc_field(label: "", id: "name") { "" } }
      assert_raises(ArgumentError) { view.lc_field(label: "Name", id: nil) { "" } }
      assert_raises(ArgumentError) { view.lc_field(label: "Name", id: "name", size: :lg) { "" } }
    end

    test "a fieldset names a group, describes itself and is styled from data-invalid" do
      html = render('<%= lc_fieldset(legend: "Split", id: "split", hint: "Pick one", error: "Choose how to split", size: :sm) do %><input name="split"><% end %>')
      fieldset = html.at_css("fieldset#split")

      assert_equal %w[lc-fieldset lc-fieldset--sm], fieldset["class"].split
      assert_equal "split-hint split-error", fieldset["aria-describedby"]
      assert_equal "true", fieldset["data-invalid"]
      assert_nil fieldset["aria-invalid"], "the group role does not support aria-invalid"
      assert_equal %w[Split fieldset-legend], fieldset.at_css("legend.lc-label--sm").then { |legend| [ legend.text, legend["data-slot"] ] }
      assert_equal "Pick one", fieldset.at_css("#split-hint").text
      assert_raises(ArgumentError) { view.lc_fieldset(legend: " ") { "" } }
    end

    test "an error summary is one focused alert that links each message to its control" do
      summary = fragment(view.lc_error_summary([ [ "Name can't be blank", "project_name" ], [ "The form expired", nil ], [ "", "x" ] ])).at_css("[data-slot=error-summary]")

      assert_equal %w[alert -1], [ summary["role"], summary["tabindex"] ]
      assert summary.key?("autofocus")
      assert_includes summary["class"].split, "lc-alert--destructive"
      assert_equal "There is a problem", summary.at_css("[data-slot=alert-title]").text
      assert_equal [ "Name can't be blank", "The form expired" ], summary.css("[data-slot=error-summary-list] li").map(&:text)
      assert_equal "#project_name", summary.at_css("li a.lc-link")["href"]
      assert_nil summary.css("li").last.at_css("a")
      assert_equal "3 problems", fragment(view.lc_error_summary([ [ "x", nil ] ], title: "3 problems")).at_css("[data-slot=alert-title]").text
      assert_nil view.lc_error_summary([])
    end

    test "an error summary takes a model's errors, or plain messages, as text with no links" do
      record = Struct.new(:name) { include ActiveModel::Validations; validates :name, presence: true; def self.name = "Project" }.new
      record.validate
      record.errors.add(:base, "The form expired")

      [ record.errors, record.errors.to_a, record.errors.where(:name) + record.errors.where(:base) ].each do |errors|
        summary = fragment(view.lc_error_summary(errors)).at_css("[data-slot=error-summary]")
        assert_equal [ "Name can't be blank", "The form expired" ], summary.css("li").map(&:text)
        assert_empty summary.css("li a")
      end
      assert_equal [ "Try again" ], fragment(view.lc_error_summary([ "Try again" ])).css("li").map(&:text)
      assert_nil view.lc_error_summary(nil)
      assert_nil view.lc_error_summary(Struct.new(:name) { include ActiveModel::Validations }.new.errors)
    end
  end
end
