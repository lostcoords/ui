require "test_helper"

module Lostcoords::Ui
  class TableTest < HelperTest
    test "a table sits in a focusable, named region that scrolls, which class: lands on" do
      html = render('<%= lc_table(label: "Recent activity", id: "activity", class: "mt-4", table_attributes: { class: "min-w-80" }) do %><tbody><tr><td>One</td></tr></tbody><% end %>')
      region = html.at_css("div#activity[data-slot=table-scroll]")
      table = region.at_css("> table")

      assert_equal [ %w[lc-table-scroll mt-4], "region", "0", "Recent activity" ], [ region["class"].split, region["role"], region["tabindex"], region["aria-label"] ]
      assert_equal %w[lc-table min-w-80], table["class"].split
      assert_equal "One", table.at_css("td").text
    end

    test "a heading on the page can name the region, and a scrolling table needs a name" do
      region = fragment(view.lc_table(aria: { labelledby: "members-title" }) { "" }).at_css("[role=region]")

      assert_equal "members-title", region["aria-labelledby"]
      assert_nil region.at_css("table")["aria-labelledby"]
      assert_raises(ArgumentError) { view.lc_table { "" } }
    end

    test "scroll: false is the bare table" do
      html = fragment(view.lc_table(scroll: false, label: "Totals") { "" })

      assert_nil html.at_css("[role=region]")
      assert_equal %w[lc-table Totals], html.at_css("table").then { |table| [ table["class"], table["aria-label"] ] }
    end

    test "a table without selection has no wrapper or controller" do
      html = render('<%= lc_table(label: "Totals") do |table| %><thead><tr><%= table.sort "Name", :name %></tr></thead><% end %>')

      assert_nil html.at_css("[data-controller]")
      assert_equal "table-scroll", html.children.first["data-slot"]
    end

    SORTED = <<~ERB
      <%= lc_table(label: "Expenses") do |table| %>
        <thead><tr><%= table.sort "Date", :date, default: :desc %><%= table.sort "Amount", :amount, class: "text-end" %></tr></thead>
      <% end %>
    ERB

    test "a sort header links to the page in its column's order, from the request's own query" do
      headers = sorted("/expenses", "q=lunch&page=3&sort=amount&direction=asc").css("th")
      date, amount = headers.map { |th| th.at_css("a[data-slot=table-sort]") }

      assert_equal [ nil, "ascending" ], headers.map { |th| th["aria-sort"] }
      assert_equal "col", headers.first["scope"]
      assert_includes headers.last["class"], "text-end"
      assert_equal({ "q" => "lunch", "sort" => "date", "direction" => "asc" }, query(date["href"]))
      assert_equal({ "q" => "lunch", "sort" => "amount", "direction" => "desc" }, query(amount["href"]))
      assert date["href"].start_with?("/expenses?"), "a sort link keeps the page's path"
      assert_equal "Date", date.text.strip
      assert date.at_css("svg[aria-hidden=true]"), "the arrow is decoration; aria-sort says the order"
    end

    test "the column sorted descending links to ascending, and default: marks the order the page has without a sort" do
      headers = sorted("/expenses", "sort=amount&direction=desc").css("th")
      assert_equal [ nil, "descending" ], headers.map { |th| th["aria-sort"] }
      assert_equal "asc", query(headers.last.at_css("a")["href"])["direction"]

      headers = sorted("/expenses", "").css("th")
      assert_equal [ "descending", nil ], headers.map { |th| th["aria-sort"] }
      assert_equal "asc", query(headers.first.at_css("a")["href"])["direction"]
    end

    test "first: desc asks for descending first, and the other way while it is the sort" do
      erb = '<%= lc_table(label: "Expenses") do |table| %><tr><%= table.sort "Amount", :amount, first: :desc %></tr><% end %>'
      direction = ->(query_string) { query(render_with_request("/expenses", query_string, erb).at_css("th a")["href"])["direction"] }

      assert_equal "desc", direction.("")
      assert_equal "desc", direction.("sort=date&direction=desc")
      assert_equal "asc", direction.("sort=amount&direction=desc")
      assert_equal "desc", direction.("sort=amount&direction=asc")
      assert_raises(ActionView::Template::Error) { render_with_request("/expenses", "", erb.sub(":desc", ":down")) }
    end

    test "the parameter names are the table's to choose, and page_param: nil keeps the page" do
      erb = '<%= lc_table(label: "Cards", sort_param: :order, direction_param: :dir, page_param: nil) do |table| %><tr><%= table.sort "Due", :due %></tr><% end %>'
      link = render_with_request("/cards", "order=due&dir=asc&page=2", erb).at_css("th")

      assert_equal "ascending", link["aria-sort"]
      assert_equal({ "order" => "due", "dir" => "desc", "page" => "2" }, query(link.at_css("a")["href"]))
    end

    SELECTABLE = <<~ERB
      <%= lc_table(label: "Expenses") do |table| %>
        <% table.actions "/expenses/bulk", method: :patch do %><%= lc_button "Mark paid", type: :submit %><% end %>
        <thead><tr><%= table.select_all %><th scope="col">Title</th></tr></thead>
        <tbody>
          <tr><%= table.select 7, label: "Lunch" %><td>Lunch</td></tr>
          <tr><%= table.select 8, label: "Train", checked: true %><td>Train</td></tr>
        </tbody>
      <% end %>
    ERB

    test "a selectable table sits with its bar in one lc-table controller, and each row's checkbox belongs to the bar's form" do
      html = render(SELECTABLE)
      root = html.children.first
      boxes = html.css("td[data-slot=table-select] input[type=checkbox]")
      form = html.at_css("form[data-slot=table-actions]")

      assert_equal [ "table-selection", "lc-table" ], [ root["data-slot"], root["data-controller"] ]
      assert_includes root["data-action"], "keydown->lc-table#key"
      assert_equal "%{count} selected", root["data-lc-table-other-value"]
      assert_equal [ "table-scroll", "table-bar", "table-status" ], root.element_children.map { |child| child["data-slot"] }
      assert_equal 1, html.css("[data-controller]").size, "one controller, never one per row"
      assert_equal %w[ids[] ids[]], boxes.map { |box| box["name"] }
      assert_equal %w[7 8], boxes.map { |box| box["value"] }
      assert_equal [ form["id"] ] * 2, boxes.map { |box| box["form"] }
      assert_equal [ "Select Lunch", "Select Train" ], boxes.map { |box| box["aria-label"] }
      assert_equal [ nil, "checked" ], boxes.map { |box| box["checked"] }
      assert_nil html.at_css("input[type=hidden][name='ids[]']"), "an unchecked row sends nothing"
      assert_equal [ "/expenses/bulk", "patch" ], [ form["action"], form.at_css("input[name=_method]")["value"] ]
      assert form.at_css("button[type=submit]")
    end

    test "the header checkbox selects all, and the bar opens with the server's count" do
      html = render(SELECTABLE)
      all = html.at_css("th[data-slot=table-select] input[type=checkbox]")
      bar = html.at_css("[data-slot=table-bar]")
      status = html.at_css("[data-slot=table-status]")

      assert_equal [ "Select all rows", "all", nil ], [ all["aria-label"], all["data-lc-table-target"], all["name"] ]
      assert_nil bar["hidden"], "a row rendered selected shows the bar"
      assert_equal [ "group", "1 selected" ], [ bar["role"], bar.at_css("##{bar['aria-labelledby']}").text ]
      assert bar.at_css("button[aria-label='Clear selection'][data-action='lc-table#clear']")
      assert_equal [ "status", "" ], [ status["role"], status.text ]

      assert render(SELECTABLE.sub(", checked: true", "")).at_css("[data-slot=table-bar][hidden]"), "with nothing selected the bar waits hidden"
    end

    test "without actions the checkboxes belong to the form around the table, and select_name: names them" do
      html = render('<%= lc_table(label: "Cards", select_name: "card_ids[]") do |table| %><tr><%= table.select 3, label: "犬" %></tr><% end %>')
      box = html.at_css("input[type=checkbox]")

      assert_equal [ "card_ids[]", nil ], [ box["name"], box["form"] ]
      assert_nil html.at_css("form")
      assert html.at_css("[data-slot=table-bar] [data-slot=table-count]")
    end

    test "actions come before the rows, a row needs a label, and a selectable table needs a name for its ids" do
      assert_raises(ArgumentError) { view.lc_table(label: "X") { |table| table.select(1, label: "One") + table.actions("/x") { "" }.to_s } }
      assert_raises(ArgumentError) { view.lc_table(label: "X") { |table| table.select(1) } }
      assert_raises(ArgumentError) { view.lc_table(scroll: false) { |table| table.select(1, label: "One") } }

      html = fragment(view.lc_table(scroll: false, id: "cards") { |table| table.select(1, label: "One") })
      assert_equal "cards-count", html.at_css("[data-slot=table-count]")["id"]
    end

    test "the attributes land on the outer element: the region, the bare table, or the selection's wrapper" do
      region = fragment(view.lc_table(label: "History", class: "border-t", data: { app: "history" }) { "" }).at_css("[data-slot=table-scroll]")
      assert_equal %w[lc-table-scroll border-t], region["class"].split
      assert_equal [ "history", "region" ], [ region["data-app"], region["role"] ]
      assert_nil region.at_css("table")["data-app"]

      bare = fragment(view.lc_table(scroll: false, label: "Totals", class: "min-w-max", table_attributes: { data: { app: "totals" } }) { "" }).at_css("table")
      assert_equal [ %w[lc-table min-w-max], "totals" ], [ bare["class"].split, bare["data-app"] ]

      wrapper = render('<%= lc_table(label: "Expenses", class: "mt-2", data: { app: "x" }) do |table| %><tbody><tr><%= table.select 7, label: "Lunch" %></tr></tbody><% end %>').children.first
      assert_equal [ "table-selection", "mt-2", "x", "lc-table" ], [ wrapper["data-slot"], wrapper["class"], wrapper["data-app"], wrapper["data-controller"] ]
      assert_nil wrapper.at_css("[data-slot=table-scroll]")["class"][/mt-2/]
      assert_match(/scroll_attributes: was removed in 0\.24\.0/, assert_raises(ArgumentError) { view.lc_table(label: "History", scroll_attributes: { class: "border-t" }) { "" } }.message)
    end

    test "variant: :framed frames the region that scrolls, and padding: :none drops the outer columns' padding" do
      html = fragment(view.lc_table(label: "History", variant: :framed, padding: :none) { "" })

      assert_equal %w[lc-table-scroll lc-table-scroll--framed], html.at_css("[data-slot=table-scroll]")["class"].split
      assert_equal %w[lc-table lc-table--padding-none], html.at_css("table")["class"].split
      assert_equal %w[lc-table lc-table--padding-sm], fragment(view.lc_table(label: "History", padding: :sm) { "" }).at_css("table")["class"].split
      assert_equal %w[lc-table lc-table--padding-lg], fragment(view.lc_table(label: "History", padding: :lg) { "" }).at_css("table")["class"].split
      assert_equal %w[lc-table], fragment(view.lc_table(label: "History") { "" }).at_css("table")["class"].split
      assert_raises(ArgumentError) { view.lc_table(scroll: false, variant: :framed) { "" } }
    end

    test "direction: sorts a column one way: every press asks for that order, and the sorted column keeps it" do
      erb = '<%= lc_table(label: "Cards") do |table| %><tr><%= table.sort "Newest", :created, direction: :desc %></tr><% end %>'
      header = ->(query_string) { render_with_request("/cards", query_string, erb).at_css("th") }

      assert_equal [ nil, "desc" ], header.("").then { |th| [ th["aria-sort"], query(th.at_css("a")["href"])["direction"] ] }
      assert_equal [ "descending", "desc" ], header.("sort=created&direction=desc").then { |th| [ th["aria-sort"], query(th.at_css("a")["href"])["direction"] ] }
      assert_equal "descending", header.("sort=created&direction=asc")["aria-sort"], "a one-way column reads in its own order whatever the request says"
      assert_raises(ActionView::Template::Error) { render_with_request("/cards", "", erb.sub(":desc", ":down")) }
    end

    test "select_all matching: offers every matching row in the bar, with a hidden field that waits disabled" do
      html = render(SELECTABLE.sub("table.select_all", "table.select_all(matching: 1234)"))
      root = html.children.first
      toggle = html.at_css("[data-slot=table-bar] button[data-slot=table-matching]")
      field = html.at_css("[data-slot=table-bar] input[type=hidden][name=all_matching]")

      assert_equal [ "1234", "All 1,234 selected" ], [ root["data-lc-table-matching-value"], root["data-lc-table-all-value"] ]
      assert_equal [ "Select all 1,234", "false", "hidden", "lc-table#matchAll" ], [ toggle.text.strip, toggle["aria-pressed"], toggle["hidden"], toggle["data-action"] ]
      assert_equal [ "true", "disabled", html.at_css("form[data-slot=table-actions]")["id"] ], [ field["value"], field["disabled"], field["form"] ]

      plain = render(SELECTABLE)
      assert_nil plain.at_css("[data-slot=table-matching]")
      assert_nil plain.children.first["data-lc-table-matching-value"]

      named = render('<%= lc_table(label: "Cards") do |table| %><tr><%= table.select_all matching: 40, matching_name: "every" %></tr><tr><%= table.select 1, label: "One" %></tr><% end %>')
      assert_nil named.at_css("input[name=every]")["form"], "without actions the field belongs to the form around the table"
      assert_raises(ArgumentError) { view.lc_table(label: "X") { |table| table.select_all(matching: -1) } }
    end

    test "labels and counts follow the locale" do
      html = I18n.with_locale(:ja) { render(SELECTABLE) }

      assert_equal "すべての行を選択", html.at_css("[data-lc-table-target=all]")["aria-label"]
      assert_equal "Lunchを選択", html.at_css("[data-lc-table-target=row]")["aria-label"]
      assert_equal "1件を選択中", html.at_css("[data-slot=table-count]").text
    end

    private
      def sorted(path, query_string) = render_with_request(path, query_string, SORTED)

      def render_with_request(path, query_string, erb)
        controller = ApplicationController.new
        controller.request = ActionDispatch::TestRequest.create("PATH_INFO" => path, "QUERY_STRING" => query_string)
        fragment(controller.view_context.render(inline: erb))
      end

      def query(href) = Rack::Utils.parse_query(URI(href).query)
  end
end
