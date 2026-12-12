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

      selected = render('<%= lc_tabs id: "t", label: "P", value: "b" do |tabs| %><% tabs.panel "A" do %>1<% end %><% tabs.panel "B", value: "b" do %>2<% end %><% end %>')
      assert_equal "B", selected.at_css("[aria-selected=true]").text
      assert_raises(ArgumentError) { view.lc_tabs(id: "t", label: "P") { } }
      assert_raises(ActionView::Template::Error) { render('<%= lc_tabs id: "t", label: "P", value: :x do |tabs| %><% tabs.panel "A" do %>1<% end %><% end %>') }
    end

    test "tab_param: names the query parameter the controller writes, and the address picks the tab shown first" do
      erb = '<%= lc_tabs id: "t", label: "P", tab_param: "view" do |tabs| %><% tabs.panel "A", value: "a" do %>1<% end %><% tabs.panel "B", value: "b" do %>2<% end %><% end %>'
      assert_equal "view", render(erb).at_css("[data-slot=tabs]")["data-lc-tabs-param-value"]
      assert_nil render(erb.sub(', tab_param: "view"', "")).at_css("[data-slot=tabs]")["data-lc-tabs-param-value"]

      controller = ApplicationController.new
      controller.request = ActionDispatch::TestRequest.create("QUERY_STRING" => "view=b")
      assert_equal "B", fragment(controller.view_context.render(inline: erb)).at_css("[aria-selected=true]").text
      controller.request = ActionDispatch::TestRequest.create("QUERY_STRING" => "view=gone")
      assert_equal "A", fragment(controller.view_context.render(inline: erb)).at_css("[aria-selected=true]").text
      controller.request = ActionDispatch::TestRequest.create("QUERY_STRING" => "view=b")
      assert_equal "A", fragment(controller.view_context.render(inline: erb.sub("tab_param", "value: \"a\", tab_param"))).at_css("[aria-selected=true]").text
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

    test "value: picks the tab shown first; selected: names it" do
      assert_match(/selected: was removed in 0\.24\.0; use value:/, assert_raises(ArgumentError) { view.lc_tabs(id: "t", label: "P", selected: "A") { |tabs| tabs.panel("A") { "1" } } }.message)
    end

    test "tabs pass list_attributes: to the tab list and the rest to the root" do
      html = fragment(view.lc_tabs(id: "t", label: "Graph", class: "w-full", list_attributes: { class: "justify-self-start", role: "list", data: { turbo_permanent: true } }) { |tabs| tabs.panel("A", class: "p-4") { "1" } })
      list = html.at_css("[role=tablist]")
      assert_equal %w[lc-toggle-group lc-toggle-group--segmented justify-self-start], list["class"].split
      assert_equal %w[tabs-list true Graph], [ list["data-slot"], list["data-turbo-permanent"], list["aria-label"] ]
      assert_equal %w[lc-tabs w-full], html.at_css("#t[data-slot=tabs]")["class"].split
      assert_equal "p-4", html.at_css("[role=tabpanel]")["class"]
      assert_match(/lc_tabs has no list: option; did you mean list_attributes:\?/, assert_raises(ArgumentError) { view.lc_tabs(id: "t", label: "P", list: { class: "x" }) { |tabs| tabs.panel("A") { "1" } } }.message)
    end

    test "tabs reject panels whose labels collide" do
      assert_raises(ArgumentError) { view.lc_tabs(id: "t", label: "T") { |tabs| tabs.panel("a b") { "1" }; tabs.panel("a b") { "2" } } }
      assert_nothing_raised { view.lc_tabs(id: "t", label: "T") { |tabs| tabs.panel("a b") { "1" }; tabs.panel("a-b") { "2" } } }
    end
  end
end
