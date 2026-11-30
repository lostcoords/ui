require "test_helper"

module Lostcoords::Ui
  class CollapsibleTest < HelperTest
    test "collapsibles keep the titled card by default" do
      details = render('<%= lc_collapsible title: "Details" do %>Body<% end %>').at_css("details")
      assert_includes details["class"].split, "lc-card"
      assert_equal "Details", details.at_css("summary").text
      assert_nil details.at_css("[data-slot=collapsible-indicator]")
    end

    test "collapsibles take a custom summary without a card" do
      html = render(<<~ERB)
        <%= lc_collapsible card: false, indicator: :chevron, summary_class: "px-3 hover:bg-muted", data: { form_target: "split" } do |collapsible| %>
          <% collapsible.summary data: { form_target: "summary" } do %><span>Language</span><span>English</span><% end %>
          <p>Options</p>
        <% end %>
      ERB
      details = html.at_css("details")
      summary = details.at_css("> summary")
      assert_not_includes details["class"].split, "lc-card"
      assert_includes details["class"].split, "lc-collapsible"
      assert_equal "lc-collapsible", details["data-controller"]
      assert_equal "split", details["data-form-target"]
      assert_equal "summary", summary["data-form-target"]
      assert_equal %w[Language English], summary.css("span").map(&:text)
      assert summary.at_css("svg[data-slot=collapsible-indicator][aria-hidden=true]")
      assert_includes summary["class"].split, "px-3"
      assert_includes summary["class"].split, "list-none"
      assert_equal "Options", details.at_css("[data-slot=collapsible-content] p").text
    end

    test "collapsibles need a title or a summary and a known indicator" do
      assert_raises(ArgumentError) { view.lc_collapsible { "Body" } }
      assert_raises(ArgumentError) { view.lc_collapsible(title: "Details", indicator: :arrow) }
      summary = fragment(view.lc_collapsible(title: "Invite", indicator: :none, summary_class: view.lc_button_class(variant: :secondary, size: :sm))).at_css("summary")
      assert_includes summary["class"].split, "inline-flex"
      assert_not_includes summary["class"].split, "flex"
    end

    test "a collapsible with button: styles its summary as that button" do
      summary = fragment(view.lc_collapsible(title: "Invite", card: false, button: { variant: :secondary, size: :sm }, summary_class: "w-fit") { "Form" }).at_css("summary")
      assert_equal view.lc_tw(view.lc_button_class(variant: :secondary, size: :sm), "list-none [&::-webkit-details-marker]:hidden w-fit"), summary["class"]
      assert_raises(ArgumentError) { view.lc_collapsible(title: "Invite", button: { block: true }) }
    end

    test "disclosures own accessible native structure" do
      disclosure = fragment(view.lc_collapsible(title: "Details", open: true) { view.tag.p("Body") })
      assert disclosure.at_css("details[open]")
      assert_equal "Details", disclosure.at_css("summary").text
      assert_equal "Body", disclosure.at_css("details > div p").text
      assert_equal "click->lc-collapsible#toggle", disclosure.at_css("details")["data-action"]
    end
  end
end
