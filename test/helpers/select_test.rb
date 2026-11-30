require "test_helper"

module Lostcoords::Ui
  class SelectTest < HelperTest
    test "a select sits in the span that draws its chevron and keeps its name and selected option" do
      wrapper = fragment(view.lc_select([ [ "Euro", "EUR" ], [ "Yen", "JPY" ] ], name: "currency", selected: "JPY", size: :sm, class: "tabular-nums", id: "currency")).at_css("span[data-slot=select-wrapper]")
      select = wrapper.at_css("select#currency")

      assert_equal %w[lc-select lc-select--sm], wrapper["class"].split
      assert_equal %w[currency tabular-nums select], [ select["name"], select["class"], select["data-slot"] ]
      assert_equal "JPY", select.at_css("option[selected]")["value"]
      assert_raises(ArgumentError) { view.lc_select([], size: :xl) }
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

    test "a multiple or sized select is a list, and hidden: and wrapper_attributes: go to the span" do
      list = fragment(view.lc_select(%w[a b c], name: "tags[]", multiple: true)).at_css("span")
      assert_equal %w[lc-select lc-select--md lc-select--list], list["class"].split
      assert_includes fragment(view.lc_select(%w[a b c], name: "tag", size: 3)).at_css("span")["class"], "lc-select--list"

      hidden = fragment(view.lc_select(%w[a], name: "tag", hidden: true, wrapper_attributes: { id: "tag-wrap", class: "w-40" })).at_css("span#tag-wrap")
      assert hidden.key?("hidden")
      assert_equal %w[lc-select lc-select--md w-40], hidden["class"].split
      refute hidden.at_css("select").key?("hidden")
    end
  end
end
