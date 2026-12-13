require "test_helper"

module Lostcoords::Ui
  class CollapsibleTest < HelperTest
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

    test "disclosures own accessible native structure" do
      disclosure = fragment(view.lc_collapsible(title: "Details", open: true) { view.tag.p("Body") })
      assert disclosure.at_css("details[open]")
      assert_equal "Details", disclosure.at_css("summary").text
      assert_equal "Body", disclosure.at_css("details > div p").text
      assert_nil disclosure.at_css("details")["data-action"]
    end
  end
end
