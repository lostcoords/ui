require "test_helper"

module Lostcoords::Ui
  class CardTest < HelperTest
    test "linked cards use native anchors with captured and escaped content" do
      html = view.lc_card(href: '/guide?query="cards"&sort=new', target: "_blank", rel: "noopener", data: { turbo_frame: "_top" }) { view.tag.h2("<Guide>") }
      card = fragment(html).at_css("a")
      assert_equal '/guide?query="cards"&sort=new', card["href"]
      assert_equal "_blank", card["target"]
      assert_equal "noopener", card["rel"]
      assert_equal "_top", card["data-turbo-frame"]
      assert_equal "<Guide>", card.at_css("h2").text
      assert_nil card.at_css("guide")
      assert_nil card["role"]
      assert_includes card["class"].split, "flex"
      assert_includes card["class"].split, "hover:bg-accent"

      plain_card = fragment(view.lc_card(interactive: true) { "Details" }).at_css("div")
      assert_nil plain_card["href"]
      assert_nil plain_card["role"]
      assert_nil plain_card["tabindex"]
    end

    test "an unpadded card clips its children to its corners" do
      classes = view.lc_card_class(padding: :none).split
      assert_includes classes, "overflow-clip"
      assert_includes classes, "border-0"
    end

    test "cards yield header, content and footer parts with slots" do
      html = render(<<~ERB)
        <%= lc_card do |card| %>
          <%= card.header title: "Members", description: "People here" do %><%= lc_button "Invite" %><% end %>
          <%= card.content do %>Body<% end %>
          <%= card.footer do %>Save<% end %>
        <% end %>
      ERB
      card = html.at_css("[data-slot=card]")
      assert_includes card["class"].split, "gap-inset"
      assert_equal "Members", card.at_css("h3[data-slot=card-title]").text
      assert_equal "People here", card.at_css("[data-slot=card-description]").text
      assert card.at_css("[data-slot=card-action] button[data-slot=button]")
      assert_equal %w[card-header card-content card-footer], card.element_children.map { it["data-slot"] }
    end

    test "cards render as the element their content needs" do
      card = fragment(view.lc_card(as: :section, padding: :sm, class: "grid gap-4", aria: { label: "Totals" }) { "Total" }).at_css("section[data-slot=card]")

      assert_equal "Totals", card["aria-label"]
      assert_includes card["class"].split, "grid"
      assert_not_includes card["class"].split, "flex"
      assert_raises(ArgumentError) { view.lc_card(as: :span) { "Total" } }
      assert_not_includes fragment(view.lc_card(padding: :none) { "List" }).at_css("div")["class"].split, "gap-inset"
    end

    test "surfaces capture content with merged attributes" do
      html = view.lc_card(id: "content", class: "p-8", data: { controller: "example" }) { view.tag.h2("Title") }
      surface = fragment(html).at_css("div#content")
      assert_equal "Title", surface.at_css("h2").text
      assert_includes surface["class"].split, "p-8"
      assert_equal "example", surface["data-controller"]
    end

    test "cards reject an unknown padding" do
      assert_raises(ArgumentError) { view.lc_card(padding: :missing) }
    end
  end
end
