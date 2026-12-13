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
      assert_equal "view", render(erb).at_css("[data-slot=tabs]")["data-lc-tabs-param"]
      assert_nil render(erb.sub(', tab_param: "view"', "")).at_css("[data-slot=tabs]")["data-lc-tabs-param"]

      controller = ApplicationController.new
      controller.request = ActionDispatch::TestRequest.create("QUERY_STRING" => "view=b")
      assert_equal "B", fragment(controller.view_context.render(inline: erb)).at_css("[aria-selected=true]").text
      controller.request = ActionDispatch::TestRequest.create("QUERY_STRING" => "view=gone")
      assert_equal "A", fragment(controller.view_context.render(inline: erb)).at_css("[aria-selected=true]").text
      controller.request = ActionDispatch::TestRequest.create("QUERY_STRING" => "view=b")
      assert_equal "A", fragment(controller.view_context.render(inline: erb.sub("tab_param", "value: \"a\", tab_param"))).at_css("[aria-selected=true]").text
    end

    test "tabs reject panels whose labels collide" do
      assert_raises(ArgumentError) { view.lc_tabs(id: "t", label: "T") { |tabs| tabs.panel("a b") { "1" }; tabs.panel("a b") { "2" } } }
      assert_nothing_raised { view.lc_tabs(id: "t", label: "T") { |tabs| tabs.panel("a b") { "1" }; tabs.panel("a-b") { "2" } } }
    end
  end
end
