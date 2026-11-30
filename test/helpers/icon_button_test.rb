require "test_helper"

module Lostcoords::Ui
  class IconButtonTest < HelperTest
    test "an icon button is named by its label and is a ghost circle by default" do
      button = fragment(view.lc_icon_button("Close", icon: "x-mark")).at_css("button")

      assert_equal "button", button["type"]
      assert_equal "Close", button["aria-label"]
      assert_equal "icon-button", button["data-slot"]
      assert_equal %w[lc-icon-button lc-icon-button--ghost lc-icon-button--md], button["class"].split
      assert_equal "true", button.at_css("svg")["aria-hidden"]
    end

    test "size, icon size, shape, variant and tone are classes" do
      button = fragment(view.lc_icon_button("Delete", icon: "trash", size: :sm, icon_size: :lg, shape: :square, variant: :outline, tone: :destructive)).at_css("button")
      assert_equal %w[lc-icon-button lc-icon-button--outline lc-icon-button--destructive lc-icon-button--sm lc-icon-button--icon-lg lc-icon-button--square], button["class"].split

      glass = fragment(view.lc_icon_button("Add", icon: "plus", variant: :glass)).at_css("button")
      assert_equal %w[lc-icon-button lc-icon-button--glass lc-icon-button--md lc-glass lc-glass--bar], glass["class"].split
      assert_raises(ArgumentError) { view.lc_icon_button("Add", icon: "plus", shape: :star) }
      assert_raises(ArgumentError) { view.lc_icon_button("Add", icon: "plus", icon_size: :xl) }
    end

    test "it needs a name and an icon or a block" do
      assert_raises(ArgumentError) { view.lc_icon_button("", icon: "plus") }
      assert_raises(ArgumentError) { view.lc_icon_button("Add", icon: "plus", aria: { label: "" }) }
      assert_raises(ArgumentError) { view.lc_icon_button("Add") }
      custom = render('<%= lc_icon_button("Account") do %><span class="initials">AL</span><% end %>').at_css("button")
      assert_equal "AL", custom.at_css(".initials").text
      assert_nil custom.at_css("svg")
    end

    test "links and button forms take the same look" do
      link = fragment(view.lc_icon_button_link_to("Settings", "/settings", icon: "cog-6-tooth")).at_css("a")
      assert_equal "/settings", link["href"]
      assert_equal "Settings", link["aria-label"]
      assert_raises(ArgumentError) { view.lc_icon_button_link_to("Settings", "/settings", icon: "cog-6-tooth", disabled: true) }

      form = fragment(view.lc_icon_button_to("Remove", "/items/1", icon: "trash", method: :delete, form_attributes: { data: { turbo_frame: "_top" } })).at_css("form")
      assert_equal "delete", form.at_css("input[name=_method]")["value"]
      assert_equal "lc-button-form", form["class"]
      assert_equal "_top", form["data-turbo-frame"]
      assert_equal "Remove", form.at_css("button")["aria-label"]
    end

    test "tooltip: true echoes the label without describing the button twice" do
      html = fragment(view.lc_icon_button("Copy link", icon: "link", tooltip: true))
      tooltip = html.at_css("[data-slot=tooltip]")
      content = tooltip.at_css("[data-slot=tooltip-content]")

      assert_equal "Copy link", content.text
      assert_equal "true", content["aria-hidden"]
      assert_nil content["role"]
      assert_nil tooltip.at_css("button")["aria-describedby"]
    end

    test "tooltip text describes the button through a random id, so ids never repeat across renders" do
      first, second = Array.new(2) { fragment(view.lc_icon_button("Copy link", icon: "link", tooltip: "Anyone with the link can view")) }
      content = first.at_css("[data-slot=tooltip-content]")

      assert_equal "tooltip", content["role"]
      assert_match(/\Alc-tooltip-[A-Za-z0-9]{8}\z/, content["id"])
      assert_equal content["id"], first.at_css("button")["aria-describedby"]
      assert_equal "Copy link", first.at_css("button")["aria-label"]
      refute_equal content["id"], second.at_css("[data-slot=tooltip-content]")["id"]
      assert_nil fragment(view.lc_icon_button("Copy link", icon: "link", tooltip: false)).at_css("[data-slot=tooltip]")
    end
  end
end
