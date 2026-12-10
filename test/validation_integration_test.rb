require "test_helper"

module Lostcoords::Ui
  # Live validation's server half, through the docs app's DocsProjectsController, which does what a
  # host's action does: return render :new if lc_validating?(@project) || !@project.save.
  class ValidationIntegrationTest < ActionDispatch::IntegrationTest
    def validate(params, changed:, touched: changed)
      encode = ->(names) { names.map { |name| ERB::Util.url_encode(name) }.join(" ") }
      post docs_projects_path, params: { docs_project: params }, headers: { "X-Lc-Validate" => encode.(changed), "X-Lc-Touched" => encode.(touched) }
      Nokogiri::HTML(response.body)
    end

    test "a validation renders the form again without saving, with errors only for the fields the person changed" do
      page = validate({ name: "", email: "nope" }, changed: [ "docs_project[email]" ])

      assert_response :unprocessable_content
      assert_equal "true", page.at_css("#docs_project_email")["aria-invalid"]
      assert_nil page.at_css("#docs_project_name")["aria-invalid"]
      assert_equal [ "Error: Email is not an email address" ], page.css("[data-slot=field-error]").map(&:text)
      assert_equal "nope", page.at_css("#docs_project_email")["value"]
    end

    test "every touched field shows its errors, not only the one that changed last" do
      page = validate({ name: "", email: "nope" }, changed: [ "docs_project[email]" ], touched: [ "docs_project[name]" ])

      assert_equal %w[true true], page.css("#docs_project_name, #docs_project_email").map { it["aria-invalid"] }
    end

    test "a valid validation answers with the form, not a redirect" do
      page = validate({ name: "Atlas", email: "team@example.com" }, changed: [ "docs_project[name]" ])

      assert_response :unprocessable_content
      assert_empty page.css("[data-slot=field-error]")
      assert page.at_css("form#project-form[data-lc-validate]")
    end

    test "a real submit shows every error, and saves when the form is valid" do
      post docs_projects_path, params: { docs_project: { name: "", email: "nope" } }
      assert_response :unprocessable_content
      page = Nokogiri::HTML(response.body)
      assert_equal 2, page.css("[data-slot=field-error]").size
      assert page.at_css("form#project-form").key?("data-lc-dirty"), "a form that failed to save starts dirty"

      post docs_projects_path, params: { docs_project: { name: "Atlas" } }
      assert_redirected_to root_path
    end
  end
end
