require "test_helper"

module Lostcoords::Ui
  class CopyButtonTest < HelperTest
    # The document's listener copies from every copy button, so a button carries no Stimulus wiring
    # for Stimulus to connect.
    test "a copy button carries no controller or actions" do
      html = fragment(view.lc_copy_button("Copy", value: "a"))

      assert_empty html.css("[data-controller], [data-action]")
      assert_empty html.css("*").flat_map { |node| node.attributes.keys.grep(/\Adata-lc-copy-.*-(value|target)\z/) }
    end

    test "keep_label: leaves the other states' labels to the status, so none holds the button wider" do
      root = fragment(view.lc_copy_button("Share", share: { url: "https://example.com" }, copied_label: "Link copied", error_label: "Try again", keep_label: true)).at_css("[data-slot=copy]")
      content = root.at_css("[data-slot=copy-content]")

      assert_equal "Share", content["data-idle"]
      assert_nil content["data-copied"]
      assert_nil content["data-error"]
      assert_equal "Link copied", root.at_css("[role=status]")["data-copied"]
      assert_nothing_raised { view.lc_copy_button("Share", value: "a", keep_label: true, icon_only_until: :sm) }
      assert_raises(ArgumentError) { view.lc_copy_button("Share", value: "a", keep_label: true, icon_only: true) }
    end

    test "labels follow the view locale" do
      I18n.with_locale(:ja) do
        button = fragment(view.lc_copy_button(value: "a")).at_css("button")
        assert_equal "コピー", button["aria-label"]
      end
    end
  end
end
