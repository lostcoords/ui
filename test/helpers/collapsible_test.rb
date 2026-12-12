require "test_helper"

module Lostcoords::Ui
  class CollapsibleTest < HelperTest
    test "collapsibles keep the titled card by default" do
      details = render('<%= lc_collapsible title: "Details" do %>Body<% end %>').at_css("details")
      assert_equal %w[lc-card lc-collapsible], details["class"].split
      assert_equal "Details", details.at_css("summary > [data-slot=collapsible-title]").text
      assert_nil details.at_css("[data-slot=collapsible-indicator]")
    end

    test "collapsibles take a custom summary without a card" do
      html = render(<<~ERB)
        <%= lc_collapsible variant: :plain, indicator: :chevron, summary_attributes: { class: "px-3 hover:bg-muted" }, data: { form_target: "split" } do |collapsible| %>
          <% collapsible.summary data: { form_target: "summary" } do %><span>Language</span><span>English</span><% end %>
          <p>Options</p>
        <% end %>
      ERB
      details = html.at_css("details")
      summary = details.at_css("> summary")
      assert_equal %w[lc-collapsible lc-collapsible--chevron], details["class"].split
      assert_nil details["data-controller"]
      assert_equal "split", details["data-form-target"]
      assert_equal "summary", summary["data-form-target"]
      assert_equal %w[Language English], summary.css("span").map(&:text)
      assert summary.at_css("svg[data-slot=collapsible-indicator][aria-hidden=true]")
      assert_equal "px-3 hover:bg-muted", summary["class"]
      assert_equal "Options", details.at_css("[data-slot=collapsible-content] p").text
    end

    test "indicator_position: :start puts the chevron before the summary" do
      details = render('<%= lc_collapsible title: "Meanings", indicator: :chevron, indicator_position: :start do %>Body<% end %>').at_css("details")

      assert_equal %w[lc-card lc-collapsible lc-collapsible--chevron lc-collapsible--start], details["class"].split
      assert_equal %w[collapsible-indicator collapsible-title], details.at_css("summary").element_children.map { |child| child["data-slot"] }
      assert_equal %w[collapsible-title collapsible-indicator], render('<%= lc_collapsible title: "A", indicator: :chevron do %>B<% end %>').at_css("summary").element_children.map { |child| child["data-slot"] }
      assert_raises(ArgumentError) { view.lc_collapsible(title: "A", indicator_position: :start) { "B" } }
      assert_raises(ArgumentError) { view.lc_collapsible(title: "A", indicator: :chevron, indicator_position: :top) { "B" } }
    end

    test "collapsibles need a title or a summary and a known indicator" do
      assert_raises(ArgumentError) { view.lc_collapsible { "Body" } }
      assert_raises(ArgumentError) { view.lc_collapsible(title: "Details", indicator: :arrow) }
      assert_equal %w[lc-card lc-collapsible lc-collapsible--none], fragment(view.lc_collapsible(title: "Invite", indicator: :none)).at_css("details")["class"].split
    end

    test "card: is variant: now, and the 0.17 options are no options" do
      assert_equal "card: was removed in 0.24.0; use variant: :plain for card: false; variant: :card is the default", assert_raises(ArgumentError) { view.lc_collapsible(title: "Invite", card: false) }.message
      assert_raises(ArgumentError) { view.lc_collapsible(title: "Invite", variant: :ghost) }
      assert_raises(ArgumentError) { view.lc_collapsible(title: "Invite", summary_class: "w-fit") }
      assert_raises(ArgumentError) { view.lc_collapsible(title: "Invite", button: { variant: :secondary }) }
    end

    test "collapsibles in a group share a details name" do
      details = fragment(view.lc_collapsible(title: "Wi-Fi", group: "faq") { "Yes" }).at_css("details")
      assert_equal "faq", details["name"]
      assert_nil fragment(view.lc_collapsible(title: "Wi-Fi") { "Yes" }).at_css("details")["name"]
    end

    test "disclosures own accessible native structure" do
      disclosure = fragment(view.lc_collapsible(title: "Details", open: true) { view.tag.p("Body") })
      assert disclosure.at_css("details[open]")
      assert_equal "Details", disclosure.at_css("summary").text
      assert_equal "Body", disclosure.at_css("details > div p").text
      assert_nil disclosure.at_css("details")["data-action"]
    end
  end
end
