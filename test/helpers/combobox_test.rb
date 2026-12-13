require "test_helper"

module Lostcoords::Ui
  class ComboboxTest < HelperTest
    CHOICES = [ [ "Alex", 1 ], [ "Sam", 2, { detail: "sam@example.com", keywords: "samuel" } ], "Yuki" ].freeze

    test "choices render a native select for no JavaScript and a hidden field that takes over" do
      html = fragment(view.lc_combobox(id: "payer", name: "expense[payer_id]", label: "Paid by", choices: CHOICES, value: 2, class: "max-w-md", input_attributes: { class: "w-72" }))
      root = html.at_css("[data-slot=combobox]")
      select = root.at_css("[data-slot=combobox-fallback] select")
      input = root.at_css("input[role=combobox]")
      value = root.at_css("input[type=hidden][data-slot=combobox-value]")

      assert_equal %w[lc-combobox max-w-md], root["class"].split
      assert_equal "lc-combobox", root["data-controller"]
      assert_equal "expense[payer_id]", select["name"]
      assert_equal "payer-select", select["id"]
      assert_equal "Paid by", select["aria-label"]
      assert_equal [ "", "1", "2", "Yuki" ], select.css("option").map { |option| option["value"] }
      assert_equal "2", select.at_css("option[selected]")["value"]

      assert_equal "hidden", root.at_css("[data-slot=combobox-field]")["hidden"]
      assert_equal "payer", input["id"]
      assert_nil input["name"], "the select sends the value without JavaScript"
      assert_equal "Sam", input["value"]
      assert_equal "Paid by", input["aria-label"]
      assert_equal "false", input["aria-expanded"]
      assert_equal "list", input["aria-autocomplete"]
      assert_equal "payer-listbox", input["aria-controls"]
      assert_includes input["class"].split, "w-72"

      assert_equal "expense[payer_id]", value["name"]
      assert_equal "2", value["value"]
      assert_equal "disabled", value["disabled"], "lc-combobox enables it once it has disabled the select"
    end

    # Unsaved changes compares the hidden fields with what the root rendered, and a draft keeps the labels.
    test "an option takes a detail, keywords and leading content hidden from assistive technology" do
      option = fragment(view.lc_combobox_option("Alex <Lee>", 1, detail: "Designer", keywords: "alex@example.com", leading: view.lc_avatar("Alex Lee", size: :xs), id: "alex")).at_css("[role=option]")

      assert_equal "lc-combobox-option", option["class"]
      assert_equal "alex", option["id"]
      assert_equal "1", option["data-value"]
      assert_equal "false", option["aria-selected"]
      assert_equal "Alex <Lee>", option.at_css("[data-slot=combobox-option-label]").text
      assert_equal "true", option.at_css("[data-slot=combobox-option-leading]")["aria-hidden"]
      assert_equal "Alex", fragment(view.lc_combobox_option("Alex")).at_css("[role=option]")["data-value"]
      assert_raises(ArgumentError) { view.lc_combobox_option("") }
    end

    test "results render the options in the frame the request names, or id:'s" do
      frame = fragment(view.lc_combobox_results(id: "cafe") { view.lc_combobox_option("Fuglen", "fuglen") }).at_css("turbo-frame")
      assert_equal "cafe-results", frame["id"]
      assert_equal "Fuglen", frame.at_css("[role=option]").text.strip

      controller = ApplicationController.new
      controller.request = ActionDispatch::TestRequest.create("HTTP_TURBO_FRAME" => "visit-cafe-results")
      assert_equal "visit-cafe-results", fragment(controller.view_context.lc_combobox_results { "" }).at_css("turbo-frame")["id"]
    end

    test "results need an id outside a frame request" do
      assert_raises(ArgumentError) { view.lc_combobox_results { "" } }
    end

    test "translations name the remove button, the notes and the count" do
      I18n.with_locale(:ja) do
        root = fragment(view.lc_combobox(id: "x", label: "支払った人", choices: [ "田中" ], value: "田中", multiple: true)).at_css("[data-slot=combobox]")
        assert_equal "田中を削除", root.at_css("[data-slot=combobox-chip-remove]")["aria-label"]
        assert_equal "一致するものがありません", root["data-lc-combobox-empty"]
        assert_equal "候補%{count}件", root["data-lc-combobox-other"]
      end
    end
  end
end
