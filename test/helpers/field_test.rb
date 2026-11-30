require "test_helper"

module Lostcoords::Ui
  class FieldTest < HelperTest
    test "fields yield an object that splats into controls and accept several errors" do
      html = render('<%= lc_field label: "Name", id: "n", error: ["Too short", "Taken"] do |field| %><%= lc_input **field %><% end %>')
      input = html.at_css("input")
      assert_equal "n", input["id"]
      assert_equal "true", input["aria-invalid"]
      assert_equal "n-error", input["aria-describedby"]
      assert_equal %w[Too\ short Taken], html.at_css("[data-slot=field-error]").children.select(&:text?).map(&:text)
      assert_equal "true", html.at_css("[data-slot=field]")["data-invalid"]
    end

    test "fields label native controls and connect hints and errors" do
      html = view.lc_field(label: "Email", id: "email", hint: "Work email", error: "Enter an email") do |control|
        view.lc_input(name: "email", **control)
      end
      field = fragment(html)
      assert_equal "email", field.at_css("label")["for"]
      assert_equal "email-hint email-error", field.at_css("input")["aria-describedby"]
      assert_equal "true", field.at_css("input")["aria-invalid"]
      assert_equal "Enter an email", field.at_css("[role=alert]").text
    end

    test "compact fieldsets match compact fields" do
      fieldset = fragment(view.lc_fieldset(legend: "Icon", size: :sm) { "" }).at_css("fieldset")
      assert_equal "fieldset-legend", fieldset.at_css("legend")["data-slot"]
      assert_includes fieldset["class"].split, "gap-tight"
      assert_includes fieldset.at_css("legend")["class"].split, "text-caption"
      assert_includes fieldset.at_css("legend")["class"].split, "mb-tight"
      assert_raises(ArgumentError) { view.lc_fieldset(legend: "Icon", size: :lg) { "" } }
    end

    test "field spacing belongs inside fields and caller layout controls sibling spacing" do
      html = view.tag.div(class: "grid gap-5") do
        view.safe_join([ "first", "second" ].map do |id|
          view.lc_field(label: id.capitalize, id: id, hint: "Help") do |control|
            view.lc_input(**control)
          end
        end)
      end
      fields = fragment(html).at_css("div").element_children

      assert_equal 2, fields.length
      fields.each do |field|
        assert_equal [ "label", "input", "p" ], field.element_children.map(&:name)
        assert_includes field["class"].split, "grid"
        assert_includes field["class"].split, "gap-related"
        assert_empty field["class"].split.grep(/(?:^|:)m[bt]-/)
        assert_empty field.at_css("label")["class"].split.grep(/(?:^|:)m[bt]-/)
      end
    end

    test "fieldsets name a group of controls and connect hints and errors" do
      html = view.lc_fieldset(legend: "Split", id: "split", hint: "Who pays", error: "Pick one", class: "gap-2") { view.lc_toggle("Equal") }
      fieldset = fragment(html).at_css("fieldset#split")
      assert_equal "Split", fieldset.at_css("> legend").text
      assert fieldset.at_css("> button[aria-pressed]")
      assert_equal "split-hint split-error", fieldset["aria-describedby"]
      assert_equal "true", fieldset["aria-invalid"]
      assert_includes fieldset["class"].split, "gap-2"
      refute_includes fieldset["class"].split, "gap-related"
      assert_nil fragment(view.lc_fieldset(legend: "Split", hint: "Who pays") { "" }).at_css("fieldset")["aria-describedby"]
      assert_raises(ArgumentError) { view.lc_fieldset(legend: " ") { "" } }
    end
  end
end
