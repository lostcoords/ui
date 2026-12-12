require "test_helper"

module Lostcoords::Ui
  class CardTest < HelperTest
    test "a card is a surface around its block" do
      card = render('<%= lc_card(id: "notes", class: "w-full", aria: { labelledby: "notes-title" }) do %><h3 id="notes-title">Notes</h3><% end %>').at_css("#notes")

      assert_equal "div", card.name
      assert_equal "card", card["data-slot"]
      assert_equal %w[lc-card w-full], card["class"].split
      assert_equal "notes-title", card["aria-labelledby"]
      assert_equal "Notes", card.at_css("h3").text
    end

    test "padding, tone, variant and the element are options" do
      card = ->(**options) { fragment(view.lc_card(**options) { "Body" }).children.first }

      assert_equal %w[lc-card lc-card--padding-sm], card.(padding: :sm)["class"].split
      assert_equal %w[lc-card lc-card--padding-none lc-card--destructive], card.(padding: "none", tone: :destructive)["class"].split
      assert_equal %w[section li form], %i[section li form].map { |element| card.(as: element).name }
      assert_equal %w[lc-card lc-card--padding-lg], card.(padding: :lg)["class"].split
      assert_raises(ArgumentError) { card.(padding: :xl) }
      assert_raises(ArgumentError) { card.(tone: :warning) }
      assert_equal %w[lc-card lc-card--page], card.(variant: :page)["class"].split
      assert_raises(ArgumentError) { card.(variant: :muted) }
    end

    test "a card that is one link holds a stretched link, and href: says so" do
      card = render('<%= lc_card do %><%= lc_heading(level: 3) do %><%= lc_link "Design system", "/projects/1", stretch: true %><% end %><p>Open the project.</p><% end %>').at_css("[data-slot=card]")

      assert_equal "div", card.name
      link = card.at_css("h3 a.lc-link--stretch")
      assert_equal "/projects/1", link["href"]
      assert_equal "Design system", link.text
      assert_raises(ArgumentError) { view.lc_card(href: "/x") { "" } }
      assert_raises(ArgumentError) { view.lc_card(interactive: true) { "" } }
    end


    test "an interactive card is a variant, and its radius and end padding are variables" do
      card = fragment(view.lc_card(variant: :interactive, data: { hovered: "" }) { "Body" }).children.first

      assert_equal %w[lc-card lc-card--interactive], card["class"].split
      assert_equal "", card["data-hovered"]
    end
  end
end
