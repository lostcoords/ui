require "test_helper"

module Lostcoords::Ui
  class FileDropTest < HelperTest
    test "a file drop is a label around a hidden file input, wired for drops" do
      drop = fragment(view.lc_file_drop(name: "files", title: "Add files", hint: "Up to 10 MB", button: "Browse", accept: ".csv", multiple: true,
        input_attributes: { data: { action: "change->upload#update" } }, class: "max-w-md")).at_css("label[data-slot=file-drop]")
      input = drop.at_css("input[type=file]")

      assert_equal %w[lc-file-drop max-w-md], drop["class"].split
      assert_equal "lc-file-drop", drop["data-controller"]
      assert_includes drop["data-action"], "drop->lc-file-drop#drop"
      assert_equal %w[files .csv lc-sr-only], [ input["name"], input["accept"], input["class"] ]
      assert input.key?("multiple")
      assert_equal "change->upload#update", input["data-action"]
      assert_equal "Add files", drop.at_css("[data-slot=file-drop-title]").text
      assert_equal "Up to 10 MB", drop.at_css("[data-slot=file-drop-hint]").text
      assert_equal "true", drop.at_css("[data-slot=file-drop-button]")["aria-hidden"]
      assert_equal "files", drop.at_css("[data-slot=file-drop-files]")["data-lc-file-drop-target"]
    end

    test "limits, a preview and the row to copy come with the zone" do
      drop = fragment(view.lc_file_drop(name: "photos", title: "Add photos", multiple: true, max_bytes: 5_000_000, max_total: 20_000_000, max_edge: 2048, preview: true)).at_css("label")

      assert_equal "5000000", drop["data-lc-file-drop-max-bytes-value"]
      assert_equal "20000000", drop["data-lc-file-drop-max-total-value"]
      assert_equal "2048", drop["data-lc-file-drop-max-edge-value"]
      assert_equal "{name} is over {max}.", drop["data-lc-file-drop-too-large-value"]
      assert_equal "alert", drop.at_css("[data-slot=file-drop-error][hidden]")["role"]
      assert_equal "ul", drop.at_css("[data-slot=file-drop-files]").name
      row = drop.at_css("template[data-lc-file-drop-target=template]").children.first.then { Nokogiri::HTML5.fragment(_1.to_s) }
      assert row.at_css("img[data-slot=file-drop-thumb][hidden]")
      assert_equal "lc-file-drop#remove", row.at_css("button[data-slot=file-drop-remove]")["data-action"]
    end

    test "without limits the zone carries none, and without preview: the row has no thumbnail" do
      drop = fragment(view.lc_file_drop(name: "files", title: "Add files")).at_css("label")

      assert_nil drop["data-lc-file-drop-max-bytes-value"]
      assert_nil drop["data-lc-file-drop-too-large-value"]
      assert_nil drop.at_css("template").inner_html[/file-drop-thumb/]
    end

    test "error: marks the input and shows under the zone; disabled: disables it" do
      html = fragment(view.lc_file_drop(name: "receipt", title: "Add a receipt", error: "is too large", disabled: true))
      input = html.at_css("label input[type=file]")

      assert_equal "true", html.at_css("label")["data-invalid"]
      assert_equal %w[true receipt-error], [ input["aria-invalid"], input["aria-describedby"] ]
      assert input.key?("disabled")
      assert_equal "Error: is too large", html.at_css("label + p#receipt-error[data-slot=field-error]").text
    end

    test "it needs a title and exactly one source for the input" do
      assert_raises(ArgumentError) { view.lc_file_drop(title: "Add files") }
      assert_raises(ArgumentError) { view.lc_file_drop(name: "files", title: " ") }
      assert_raises(ArgumentError) { view.lc_file_drop(name: "files", title: "Add files") { "" } }
      assert_match(/lc_file_drop has no input: option; did you mean input_attributes:\?/, assert_raises(ArgumentError) { view.lc_file_drop(name: "files", title: "Add files", input: { id: "x" }) }.message)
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
