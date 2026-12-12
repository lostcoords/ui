require "test_helper"

module Lostcoords::Ui
  class TagInputTest < HelperTest
    def tag_input(**options) = render("<%= lc_field label: 'Tags', id: 'tags' do |field| %><%= lc_tag_input(**field, **#{options.inspect}) %><% end %>").at_css(".lc-tag-input")

    test "each tag is a chip that submits name[] once the page takes over" do
      root = tag_input(name: "place[tags]", value: %w[wifi quiet wifi])
      chips = root.css("[data-slot=tag-input-tags] > [data-slot=tag-input-tag]")
      assert_equal %w[wifi quiet], chips.map { |chip| chip.at_css("[data-slot=tag-input-text]").text }
      assert_equal "Remove wifi", chips.first.at_css("button[type=button][data-slot=tag-input-remove]")["aria-label"]
      hidden = chips.first.at_css("input[type=hidden]")
      assert_equal [ "place[tags][]", "wifi" ], [ hidden["name"], hidden["value"] ]
      assert hidden["disabled"], "a chip submits only once the page has taken over"
    end

    test "the root lists the tags it rendered, which unsaved changes compares the chips with" do
      assert_equal '["wifi","quiet"]', tag_input(name: "tags", value: %w[wifi quiet wifi])["data-lc-value"]
      assert_equal "[]", tag_input(name: "tags")["data-lc-value"]
    end

    test "without JavaScript one comma field submits the tags" do
      fallback = tag_input(name: "tags[]", value: %w[wifi quiet]).at_css("[data-slot=tag-input-fallback]")
      assert_equal [ "tags[]", "wifi, quiet" ], [ fallback["name"], fallback["value"] ]
      assert_equal "tags-label", fallback["aria-labelledby"]
      assert_nil fallback["disabled"]
    end

    test "the text field takes the field's wiring and submits nothing itself" do
      field = tag_input(name: "tags", placeholder: "Add a tag").at_css("input[data-slot=tag-input-field]")
      assert_equal %w[tags Add\ a\ tag text], [ field["id"], field["placeholder"], field["type"] ]
      assert_nil field["name"]
    end

    test "class: places the box, and input_attributes: reach the text field" do
      root = tag_input(name: "tags", class: "w-64", data: { role: "box" }, input_attributes: { data: { role: "field" } })
      assert_equal [ %w[lc-tag-input w-64], "box" ], [ root["class"].split, root["data-role"] ]
      assert_equal [ "field", "tags" ], root.at_css("input[data-slot=tag-input-field]").then { [ it["data-role"], it["id"] ] }
      assert_match(/wrapper_attributes: was removed in 0\.24\.0/, assert_raises(ArgumentError) { view.lc_tag_input(name: "tags", wrapper_attributes: {}) }.message)
    end

    test "suggestions are a datalist, and max: is the root's" do
      root = tag_input(name: "tags", suggestions: %w[terrace outlets], max: 3)
      assert_equal "tags-suggestions", root.at_css("[data-slot=tag-input-field]")["list"]
      assert_equal %w[terrace outlets], root.css("datalist#tags-suggestions option").map { |option| option["value"] }
      assert_equal "3", root["data-lc-tag-input-max"]
      assert_equal "You can add 3 at most", root.at_css("[data-slot=tag-input-status]")["data-full"]
    end

    test "a new chip comes from a template in the page's language" do
      I18n.with_locale(:ja) do
        template = tag_input(name: "tags").at_css("template[data-slot=tag-input-template]")
        assert_equal "%{tag}を削除", template.children.first.at_css("button")["aria-label"]
      end
    end

    test "a tag input needs a name and a label" do
      assert_raises(ArgumentError) { view.lc_tag_input(name: "tags") }
      assert_raises(ArgumentError) { view.lc_tag_input(aria: { label: "Tags" }) }
      assert_raises(ArgumentError) { view.lc_tag_input(name: "tags", aria: { label: "Tags" }, max: 0) }
    end
  end
end
