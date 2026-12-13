require "test_helper"

module Lostcoords::Ui
  class FieldTest < HelperTest
    test "an error is not an alert of its own and starts with a hidden prefix" do
      error = render('<%= lc_field(label: "Name", id: "name", error: [ "is too short", "is taken" ]) do |field| %><%= lc_input **field %><% end %>').at_css("p#name-error")

      assert_nil error["role"]
      assert_equal "Error: ", error.at_css(".lc-sr-only").text
      assert_equal "Error: is too shortis taken", error.text
      assert_equal 1, error.css("br").size
      assert_equal "エラー：", I18n.with_locale(:ja) { fragment(view.lc_field(label: "名前", id: "n", error: "必須です") { "" }).at_css(".lc-sr-only").text }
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
