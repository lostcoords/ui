require "test_helper"

module Lostcoords::Ui
  class ButtonTest < HelperTest
    test "a button is a typed button with the default look" do
      button = fragment(view.lc_button("Save")).at_css("button")

      assert_equal "button", button["type"]
      assert_equal "button", button["data-slot"]
      assert_equal %w[lc-button lc-button--primary lc-button--md], button["class"].split
      assert_equal "Save", button.text
    end

    test "variant, tone, size and block are classes, and the caller's classes follow them" do
      button = fragment(view.lc_button("Delete", variant: "secondary", tone: :destructive, size: :sm, block: true, class: "w-40")).at_css("button")
      assert_equal %w[lc-button lc-button--secondary lc-button--destructive lc-button--sm lc-button--block w-40], button["class"].split

      glass = fragment(view.lc_button("Menu", variant: :glass)).at_css("button")
      assert_equal %w[lc-button lc-button--glass lc-button--md lc-glass lc-glass--bar], glass["class"].split
    end

    test "options are strict and a removed one names its replacement" do
      assert_raises(ArgumentError) { view.lc_button("Save", variant: :loud) }
      assert_raises(ArgumentError) { view.lc_button("Save", tone: :warning) }
      assert_raises(ArgumentError) { view.lc_button("Save", size: :xl) }
      assert_raises(ArgumentError) { view.lc_button("Save", icon: "plus", icon_position: :top) }
      error = assert_raises(ArgumentError) { view.lc_button("Delete", variant: :destructive) }
      assert_equal "variant: :destructive was removed in 0.18.0; use tone: :destructive", error.message
      error = assert_raises(ArgumentError) { view.lc_button("More", expanded_icon: "x-mark") }
      assert_match(/expanded_icon: was removed in 0\.18\.0/, error.message)
    end

    test "an icon sits before or after the content and says which side it is on" do
      start = fragment(view.lc_button("Add", icon: "plus")).at_css("button")
      assert_equal "inline-start", start.at_css("svg")["data-icon"]
      assert_equal "true", start.at_css("svg")["aria-hidden"]
      assert_equal "svg", start.children.first.name

      trailing = fragment(view.lc_button("Next", icon: "arrow-right", icon_position: :end)).at_css("button")
      assert_equal "inline-end", trailing.at_css("svg")["data-icon"]
      assert_equal "svg", trailing.children.last.name

      block = render('<%= lc_button(icon: "plus") do %><strong>Add</strong><% end %>').at_css("button")
      assert_equal "Add", block.at_css("strong").text
    end

    test "a loading button is disabled, busy and leads with a spinner" do
      button = fragment(view.lc_button("Saving", loading: true, icon: "check")).at_css("button")

      assert button.key?("disabled")
      assert_equal "true", button["aria-busy"]
      assert_equal "spinner", button.children.first["data-slot"]
      assert_equal "inline-start", button.children.first["data-icon"]
      assert_nil button.at_css("svg"), "the spinner replaces the icon"
      assert_nil fragment(view.lc_button("Save")).at_css("button")["aria-busy"]
    end

    test "a button link is a link that can't be disabled" do
      link = fragment(view.lc_button_link_to("Docs", "/docs", variant: :outline, target: "_blank")).at_css("a")
      assert_equal "/docs", link["href"]
      assert_equal "_blank", link["target"]
      assert_equal "button", link["data-slot"]
      assert_nil link["type"]
      assert_includes link["class"].split, "lc-button--outline"

      block = render('<%= lc_button_link_to("/docs", icon: "book-open") do %>Docs<% end %>').at_css("a")
      assert_equal "/docs", block["href"]
      assert_equal "Docs", block.text.strip
      assert_raises(ArgumentError) { view.lc_button_link_to("Docs", "/docs", disabled: true) }
    end

    test "button_to keeps Rails' form, method and CSRF behaviour, and its form leaves the layout" do
      html = fragment(view.lc_button_to("Archive", "/projects/1", method: :delete, tone: :destructive, params: { soft: true },
        form_attributes: { class: "inline", data: { turbo_confirm: "Archive?" } }))
      form = html.at_css("form")
      button = form.at_css("button")

      assert_equal "/projects/1", form["action"]
      assert_equal "post", form["method"]
      assert_equal "delete", form.at_css("input[name=_method]")["value"]
      assert_equal "true", form.at_css("input[name=soft]")["value"]
      assert_equal %w[lc-button-form inline], form["class"].split
      assert_equal "Archive?", form["data-turbo-confirm"]
      assert_equal "submit", button["type"]
      assert_equal %w[lc-button lc-button--primary lc-button--destructive lc-button--md], button["class"].split
      error = assert_raises(ArgumentError) { view.lc_button_to("Archive", "/projects/1", form: { class: "inline" }) }
      assert_equal "form: takes no hash; a part's attributes are form_attributes:", error.message
    end
  end
end
