require "test_helper"

module Lostcoords::Ui
  class SelectTest < HelperTest
    test "a select sits in the span that draws its chevron, which class: places, and keeps its name and value" do
      wrapper = fragment(view.lc_select([ [ "Euro", "EUR" ], [ "Yen", "JPY" ] ], name: "currency", value: "JPY", size: :sm, class: "w-40", id: "currency", required: true,
        aria: { describedby: "currency-hint" }, data: { role: "box" }, input_attributes: { class: "tabular-nums", data: { role: "field" } })).at_css("span[data-slot=select-wrapper]")
      select = wrapper.at_css("select#currency")

      assert_equal [ %w[lc-select lc-select--sm w-40], "box" ], [ wrapper["class"].split, wrapper["data-role"] ]
      assert_equal %w[currency tabular-nums select field currency-hint], [ select["name"], select["class"], select["data-slot"], select["data-role"], select["aria-describedby"] ]
      assert select.key?("required")
      assert_equal "JPY", select.at_css("option[selected]")["value"]
      assert_raises(ArgumentError) { view.lc_select([], size: :xl) }
      assert_equal "selected: was removed in 0.24.0; use value:", assert_raises(ArgumentError) { view.lc_select([], selected: "JPY") }.message
    end

    test "a target or action in data: warns, once, that it binds to the span, and input_attributes: does not" do
      logged = StringIO.new
      logger, Rails.logger = Rails.logger, ActiveSupport::Logger.new(logged)
      Lostcoords::Ui.instance_variable_set(:@misused, nil)
      2.times { view.lc_select([], name: "unit", data: { repeat_picker_target: "unit", role: "box" }) }
      view.lc_select([], name: "unit", input_attributes: { data: { repeat_picker_target: "unit" } })
      view.lc_input(name: "q", data: { form_target: "q" })
      view.lc_input(name: "q", icon: "magnifying-glass", data: { action: "input->form#filter" })
      Rails.env = "production"
      view.lc_select([], name: "unit", data: { other_target: "unit" })

      assert_equal [ "lostcoords-ui: lc_select puts data: { repeat_picker_target } on its <span>, not on the control; pass it in input_attributes: { data: { … } }",
        "lostcoords-ui: lc_input puts data: { action } on its <span>, not on the control; pass it in input_attributes: { data: { … } }" ], logged.string.lines(chomp: true).map { it.sub(/\A.*?(lostcoords-ui:)/, '\\1') }
    ensure
      Rails.env = "test"
      Rails.logger = logger
    end

    test "prompt: and include_blank: render options, never attributes" do
      select = fragment(view.lc_select(%w[Basic Pro], name: "plan", prompt: "Choose a plan", include_blank: "None")).at_css("select")

      assert_equal [ "Choose a plan", "None", "Basic", "Pro" ], select.css("option").map(&:text)
      assert_equal [ "", "" ], select.css("option").first(2).map { |option| option["value"] }
      assert_nil select["prompt"]
      assert_nil select["include_blank"]
      blank = fragment(view.lc_select(%w[Basic], name: "plan", include_blank: true)).at_css("option")
      assert_equal [ "", "", " " ], [ blank.text, blank["value"], blank["label"] ]
    end

    test "a block renders the options" do
      select = render('<%= lc_select(name: "plan") do %><optgroup label="Paid"><option>Pro</option></optgroup><% end %>').at_css("select")
      assert_equal "Pro", select.at_css("optgroup[label=Paid] option").text
    end

    test "a multiple or sized select is a list, hidden: goes to the span, and size: takes no rows" do
      list = fragment(view.lc_select(%w[a b c], name: "tags[]", multiple: true)).at_css("span")
      assert_equal %w[lc-select lc-select--md lc-select--list], list["class"].split
      assert list.at_css("select").key?("multiple")
      sized = fragment(view.lc_select(%w[a b c], name: "tag", input_attributes: { size: 3 })).at_css("span")
      assert_equal [ true, "3" ], [ sized["class"].split.include?("lc-select--list"), sized.at_css("select")["size"] ]
      assert_match(/lc_select size: is its height, :sm, :md or :lg; the rows of a list are input_attributes: \{ size: 3 \}/, assert_raises(ArgumentError) { view.lc_select(%w[a], size: 3) }.message)
      assert_match(/wrapper_attributes: was removed in 0\.24\.0/, assert_raises(ArgumentError) { view.lc_select(%w[a], wrapper_attributes: {}) }.message)

      hidden = fragment(view.lc_select(%w[a], name: "tag", hidden: true)).at_css("span")
      assert hidden.key?("hidden")
      refute hidden.at_css("select").key?("hidden")
    end
  end
end
