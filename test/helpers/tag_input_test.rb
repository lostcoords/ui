require "test_helper"

module Lostcoords::Ui
  class TagInputTest < HelperTest
    def tag_input(**options) = render("<%= lc_field label: 'Tags', id: 'tags' do |field| %><%= lc_tag_input(**field, **#{options.inspect}) %><% end %>").at_css(".lc-tag-input")

    test "a new chip comes from a template in the page's language" do
      I18n.with_locale(:ja) do
        template = tag_input(name: "tags").at_css("template[data-slot=tag-input-template]")
        assert_equal "%{tag}を削除", template.children.first.at_css("button")["aria-label"]
      end
    end
  end
end
