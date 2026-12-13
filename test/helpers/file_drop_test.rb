require "test_helper"

module Lostcoords::Ui
  class FileDropTest < HelperTest
    test "a file drop is a label around a hidden file input, wired for drops" do
      drop = fragment(view.lc_file_drop(name: "files", title: "Add files", hint: "Up to 10 MB", button: "Browse", accept: ".csv", multiple: true,
        input_attributes: { data: { action: "change->upload#update" } }, class: "max-w-md")).at_css("label[data-slot=file-drop]")
      input = drop.at_css("input[type=file]")

      assert_equal %w[lc-file-drop max-w-md], drop["class"].split
      assert_equal "lc-file-drop", drop["data-controller"]
      assert_equal %w[files .csv lc-sr-only], [ input["name"], input["accept"], input["class"] ]
      assert input.key?("multiple")
      assert_equal "change->upload#update", input["data-action"]
      assert_equal "Add files", drop.at_css("[data-slot=file-drop-title]").text
      assert_equal "Up to 10 MB", drop.at_css("[data-slot=file-drop-hint]").text
      assert_equal "true", drop.at_css("[data-slot=file-drop-button]")["aria-hidden"]
      assert drop.at_css("[data-slot=file-drop-files]")
    end

    test "a form builder file drop wraps the attribute's file field and shows its errors" do
      html = fragment(view.lc_form_with(model: DocsProject.invalid_example, url: "/x") { |f| f.file_drop(:name, title: "CSV", accept: ".csv") })
      input = html.at_css("label[data-slot=file-drop] input[type=file]")

      assert_equal %w[docs_project[name] .csv lc-sr-only], [ input["name"], input["accept"], input["class"] ]
      assert_equal %w[true docs_project_name-error file-drop-field], [ input["aria-invalid"], input["aria-describedby"], input["data-slot"] ]
      assert_equal "true", html.at_css("label[data-slot=file-drop]")["data-invalid"]
      assert_equal "Error: Name can't be blank", html.at_css("#docs_project_name-error").text
    end
  end
end
