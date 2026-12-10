require "test_helper"

module Lostcoords::Ui
  class ComboboxTest < HelperTest
    CHOICES = [ [ "Alex", 1 ], [ "Sam", 2, { detail: "sam@example.com", keywords: "samuel" } ], "Yuki" ].freeze

    test "choices render a native select for no JavaScript and a hidden field that takes over" do
      html = fragment(view.lc_combobox(id: "payer", name: "expense[payer_id]", label: "Paid by", choices: CHOICES, value: 2, class: "w-72", wrapper_attributes: { class: "max-w-md" }))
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
    test "a named combobox lists the values it rendered, and each hidden field its label" do
      single = fragment(view.lc_combobox(id: "payer", name: "expense[payer_id]", label: "Paid by", choices: CHOICES, value: 2))
      assert_equal '["2"]', single.at_css("[data-slot=combobox]")["data-lc-value"]
      assert_equal "Sam", single.at_css("input[data-slot=combobox-value]")["data-lc-label"]

      none = fragment(view.lc_combobox(id: "payer", name: "expense[payer_id]", label: "Paid by", choices: CHOICES))
      assert_equal "[]", none.at_css("[data-slot=combobox]")["data-lc-value"]

      several = fragment(view.lc_combobox(id: "split", name: "members", label: "Split", src: "/people", value: [ [ "Alex", 1 ], [ "Sam", 2 ] ], multiple: true))
      assert_equal '["1","2"]', several.at_css("[data-slot=combobox]")["data-lc-value"]
      assert_equal %w[Alex Sam], several.css("[data-slot=combobox-chips] > [data-slot=combobox-chip] input").map { |input| input["data-lc-label"] }

      unnamed = fragment(view.lc_combobox(id: "filter", label: "Filter", choices: CHOICES))
      assert_nil unnamed.at_css("[data-slot=combobox]")["data-lc-value"], "a combobox without a name is no form field"
    end

    test "the listbox holds an option per choice, the chosen one selected" do
      html = fragment(view.lc_combobox(id: "payer", name: "payer_id", label: "Paid by", choices: CHOICES, value: "2"))
      panel = html.at_css("#payer-panel")
      listbox = panel.at_css("[role=listbox]")
      options = listbox.css("[role=option]")

      assert_equal "manual", panel["popover"]
      assert_equal "payer-listbox", listbox["id"]
      assert_equal "Paid by", listbox["aria-label"]
      assert_nil listbox["aria-multiselectable"]
      assert_equal %w[Alex Sam Yuki], options.map { |option| option.at_css("[data-slot=combobox-option-label]").text }
      assert_equal %w[1 2 Yuki], options.map { |option| option["data-value"] }
      assert_equal %w[false true false], options.map { |option| option["aria-selected"] }
      assert_equal "sam@example.com", options[1].at_css("[data-slot=combobox-option-detail]").text
      assert_equal "samuel", options[1]["data-lc-combobox-keywords"]
      assert html.at_css("[role=status][data-slot=combobox-status]")
      assert html.at_css("[data-slot=combobox-empty][hidden]")
    end

    test "src: is a text field that sends its text without JavaScript, with a Turbo frame for the options" do
      html = fragment(view.lc_combobox(id: "cafe", name: "visit[cafe_id]", label: "Cafe", src: "/cafes", param: "name", value: [ "Kohi Kobo", "7" ], icon: "magnifying-glass"))
      root = html.at_css("[data-slot=combobox]")
      input = root.at_css("input[role=combobox]")
      frame = root.at_css("[role=listbox] > turbo-frame")

      assert_nil root.at_css("select")
      assert_nil root.at_css("[data-slot=combobox-field]")["hidden"]
      assert_equal "visit[cafe_id]", input["name"]
      assert_equal "Kohi Kobo", input["value"]
      assert_equal "7", root.at_css("input[type=hidden][name='visit[cafe_id]']")["value"]
      assert_equal "/cafes", root["data-lc-combobox-src-value"]
      assert_equal "name", root["data-lc-combobox-param-value"]
      assert_equal "cafe-results", frame["id"]
      assert_nil frame["src"], "the field loads the frame as the person types"
      assert_includes frame["data-action"], "turbo:frame-load->lc-combobox#arrived"
      assert root.at_css("[data-slot=combobox-spinner]")
      assert root.at_css("svg[data-slot=input-leading]")
      assert_raises(ArgumentError) { view.lc_combobox(id: "cafe", label: "Cafe", src: "/cafes", value: "7") }
    end

    test "multiple: renders chips with a remove button and an input each, and a template for more" do
      html = fragment(view.lc_combobox(id: "split", name: "expense[member_ids]", label: "Split between", choices: CHOICES, value: [ 1, "Yuki" ], multiple: true))
      chips = html.css("[data-slot=combobox-chips] > [data-slot=combobox-chip]")

      assert_equal %w[Alex Yuki], chips.map { |chip| chip.at_css("[data-slot=combobox-chip-label]").text }
      assert_equal "Remove Alex", chips.first.at_css("button[data-slot=combobox-chip-remove]")["aria-label"]
      assert_equal [ "expense[member_ids][]" ], chips.map { |chip| chip.at_css("input")["name"] }.uniq
      assert_equal "multiple", html.at_css("select")["multiple"]
      assert_equal "expense[member_ids][]", html.at_css("select")["name"]
      assert_equal "true", html.at_css("[role=listbox]")["aria-multiselectable"]
      assert_equal "", html.at_css("[data-slot=combobox-field] ~ input[type=hidden][name='expense[member_ids][]']")["value"]
      assert_equal "Remove %{label}", html.at_css("template").children.at_css("button")["aria-label"]
      assert_nil html.at_css("input[type=hidden][data-lc-combobox-target=value]")
    end

    test "inside lc_field the field's label names the field, the select and the listbox" do
      html = render(<<~ERB)
        <%= lc_field label: "Paid by", id: "payer", hint: "Who paid the bill" do |field| %>
          <%= lc_combobox name: "payer_id", choices: [ "Alex" ], **field %>
        <% end %>
      ERB
      input = html.at_css("input[role=combobox]")

      assert_equal "payer", input["id"]
      assert_nil input["aria-label"]
      assert_equal "payer-hint", input["aria-describedby"]
      assert_equal "payer-label", html.at_css("[role=listbox]")["aria-labelledby"]
      assert_equal "payer-label", html.at_css("select")["aria-labelledby"]
      assert_equal "payer-hint", html.at_css("select")["aria-describedby"]
    end

    test "it needs a label, and choices: or src: but not both" do
      assert_raises(ArgumentError) { view.lc_combobox(id: "x", choices: [ "A" ]) }
      assert_raises(ArgumentError) { view.lc_combobox(id: "x", label: "X") }
      assert_raises(ArgumentError) { view.lc_combobox(id: "x", label: "X", choices: [ "A" ], src: "/x") }
      assert_raises(ArgumentError) { view.lc_combobox(id: "x", label: "X", choices: [ "A" ], size: :xl) }
    end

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
        assert_equal "一致するものがありません", root["data-lc-combobox-empty-value"]
        assert_equal "候補%{count}件", root["data-lc-combobox-other-value"]
      end
    end
  end
end
