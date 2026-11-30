require "test_helper"

module Lostcoords::Ui
  class TabsTest < HelperTest
    test "tabs connect tabs and panels and select the first by default" do
      html = render('<%= lc_tabs id: "t", label: "Project" do |tabs| %><% tabs.panel "Overview" do %>A<% end %><% tabs.panel "Team members", value: :team do %>B<% end %><% end %>')
      tabs = html.css("[role=tab]")
      panels = html.css("[role=tabpanel]")
      assert_equal %w[true false], tabs.map { it["aria-selected"] }
      assert_equal %w[0 -1], tabs.map { it["tabindex"] }
      assert_equal tabs.map { it["aria-controls"] }, panels.map { it["id"] }
      assert_equal [ nil, "hidden" ], panels.map { it["hidden"] }
      assert_equal "Project", html.at_css("[role=tablist]")["aria-label"]
      assert_equal "lc-tabs", html.at_css("[data-slot=tabs]")["data-controller"]

      selected = render('<%= lc_tabs id: "t", label: "P", selected: "b" do |tabs| %><% tabs.panel "A" do %>1<% end %><% tabs.panel "B", value: "b" do %>2<% end %><% end %>')
      assert_equal "B", selected.at_css("[aria-selected=true]").text
      assert_raises(ArgumentError) { view.lc_tabs(id: "t", label: "P") { } }
      assert_raises(ActionView::Template::Error) { render('<%= lc_tabs id: "t", label: "P", selected: :x do |tabs| %><% tabs.panel "A" do %>1<% end %><% end %>') }
    end

    test "tabs with japanese labels get distinct ids" do
      html = render('<%= lc_tabs id: "t", label: "期間" do |tabs| %><% tabs.panel "今月" do %>A<% end %><% tabs.panel "先月" do %>B<% end %><% tabs.panel "Team members", value: "team members!" do %>C<% end %><% end %>')
      tabs = html.css("[role=tab]")
      panels = html.css("[role=tabpanel]")
      assert_equal %w[t-0-tab t-1-tab t-2-tab], tabs.map { it["id"] }
      assert_equal %w[t-0-panel t-1-panel t-2-panel], panels.map { it["id"] }
      assert_equal tabs.map { it["id"] }, panels.map { it["aria-labelledby"] }
      assert_equal [ "今月", "先月", "team members!" ], tabs.map { it["data-value"] }
      assert_raises(ActionView::Template::Error) { render('<%= lc_tabs id: "t", label: "P" do |tabs| %><% tabs.panel "今月" do %>1<% end %><% tabs.panel "今月" do %>2<% end %><% end %>') }
    end

    test "vertical tabs declare their orientation and manual tabs their activation" do
      html = render('<%= lc_tabs id: "t", label: "P", orientation: :vertical, activation: :manual do |tabs| %><% tabs.panel "A" do %>1<% end %><% tabs.panel "B" do %>2<% end %><% end %>')
      assert_equal "vertical", html.at_css("[role=tablist]")["aria-orientation"]
      assert_includes html.at_css("[role=tablist]")["class"].split, "flex-col"
      assert_equal "manual", html.at_css("[data-slot=tabs]")["data-lc-tabs-activation-value"]

      default = render('<%= lc_tabs id: "t", label: "P" do |tabs| %><% tabs.panel "A" do %>1<% end %><% end %>')
      assert_nil default.at_css("[role=tablist]")["aria-orientation"]
      assert_nil default.at_css("[data-slot=tabs]")["data-lc-tabs-activation-value"]
      assert_raises(ArgumentError) { view.lc_tabs(id: "t", label: "P", orientation: :diagonal) { } }
      assert_raises(ArgumentError) { view.lc_tabs(id: "t", label: "P", activation: :eager) { } }
    end

    test "tabs pass list attributes to the tab list" do
      html = fragment(view.lc_tabs(id: "t", label: "Graph", list: { class: "justify-self-start", data: { turbo_permanent: true } }) { |tabs| tabs.panel("A") { "1" } })
      list = html.at_css("[role=tablist]")
      assert_includes list["class"].split, "justify-self-start"
      assert_equal "tabs-list", list["data-slot"]
      assert_equal "true", list["data-turbo-permanent"]
      assert_equal "Graph", list["aria-label"]
    end

    test "tabs reject panels whose labels collide" do
      assert_raises(ArgumentError) { view.lc_tabs(id: "t", label: "T") { |tabs| tabs.panel("a b") { "1" }; tabs.panel("a b") { "2" } } }
      assert_nothing_raised { view.lc_tabs(id: "t", label: "T") { |tabs| tabs.panel("a b") { "1" }; tabs.panel("a-b") { "2" } } }
    end
  end
end
