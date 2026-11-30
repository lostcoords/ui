require "test_helper"

module Lostcoords::Ui
  class FileDropTest < HelperTest
    test "a file drop is a label around a hidden file input with its title hint and button" do
      drop = fragment(view.lc_file_drop(name: "files", title: "Add files", hint: "Up to 10 MB", button: "Browse", accept: ".csv", multiple: true,
        input: { data: { action: "change->upload#update" } })).at_css("label[data-slot=file-drop]")
      input = drop.at_css("input[type=file]")
      assert_equal ".csv", input["accept"]
      assert input.key?("multiple")
      assert_includes input["class"].split, "sr-only"
      assert_equal "change->upload#update", input["data-action"]
      assert_equal "Add files", drop.at_css("[data-slot=file-drop-title]").text
      assert_equal "Up to 10 MB", drop.at_css("[data-slot=file-drop-hint]").text
      assert_equal "true", drop.at_css("[data-slot=file-drop-button]")["aria-hidden"]
      assert_raises(ArgumentError) { view.lc_file_drop(title: "Add files") }
    end

    test "a form builder file drop wraps the attribute's file field" do
      html = view.render(inline: '<%= lc_form_with url: "/x", scope: :import do |f| %><%= f.file_drop :file, title: "CSV", accept: ".csv" %><% end %>')
      input = fragment(html).at_css("label[data-slot=file-drop] input[type=file]")
      assert_equal "import[file]", input["name"]
      assert_includes input["class"].split, "sr-only"
    end
  end
end
