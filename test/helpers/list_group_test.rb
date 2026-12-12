require "test_helper"

module Lostcoords::Ui
  class ListGroupTest < HelperTest
    test "a list section holds a heading, the group and a footnote" do
      html = render(<<~ERB)
        <%= lc_list_section "Security", id: "security", footnote: "Sign-in methods", level: 3, class: "scroll-mt-22" do %>
          <%= lc_list_group do %><%= lc_list_row "Passkey" %><% end %>
        <% end %>
      ERB
      section = html.at_css("section#security[data-slot=list-section]")

      assert_equal %w[lc-list-section scroll-mt-22], section["class"].split
      assert_equal "security-heading", section["aria-labelledby"]
      assert_equal "Security", section.at_css("h3#security-heading[data-slot=list-section-heading]").text
      assert_equal "Sign-in methods", section.at_css("p[data-slot=list-section-footnote]").text
      assert_raises(ArgumentError) { view.lc_list_section("") }
      assert_raises(ArgumentError) { view.lc_list_section("Security", level: 7) }
    end

    test "a list group is a list whose rows are list items" do
      html = render(<<~ERB)
        <%= lc_list_group id: "rows", class: "max-w-md" do %>
          <%= lc_list_row "Passkey", subtitle: "Not set up", icon: "key" do %><button>Add</button><% end %>
          <%= lc_list_row "Apple", icon: tag.svg(data: { test: "logo" }), as: :label %>
          <%= lc_list_row class: "grid", hidden: true do %>Free<% end %>
          <%= lc_list_row href: "/docs" do %>Docs<% end %>
          <li><details>Custom</details></li>
        <% end %>
      ERB
      group = html.at_css("ul#rows[data-slot=list-group]")
      items = group.css("> li")
      rows = items.first(4).map { |item| item.element_children.first }

      assert_equal %w[list lc-list-group\ max-w-md], [ group["role"], group["class"] ]
      assert_equal 5, items.size
      assert_equal 5, group.element_children.size, "every child is a list item"
      assert_equal %w[div label div a], rows.map(&:name)
      assert rows.all? { |row| row["data-slot"] == "list-row" && row["class"].split.include?("lc-list-row") }
      assert_equal %w[lc-list-item lc-list-row], rows.first["class"].split.sort
      assert_equal "Passkey", rows.first.at_css("[data-slot=list-item-title]").text
      assert_equal "Not set up", rows.first.at_css("[data-slot=list-item-subtitle]").text
      assert_equal "true", rows.first.at_css("[data-slot=list-item-icon]")["aria-hidden"]
      assert_equal "Add", rows.first.element_children.last.text, "the block trails the text"
      assert rows[1].at_css("[data-slot=list-item-icon] svg[data-test=logo]")
      assert items[2].key?("hidden"), "hidden: moves to the list item"
      refute rows[2].key?("hidden")
      assert_nil rows[2].at_css("[data-slot=list-item-text]"), "without a title the block is the whole row"
      assert_equal "/docs", rows[3]["href"]
      assert_raises(ArgumentError) { view.lc_list_group(as: :ul) { "" } }
      assert_match(/put role: on an element around it/, assert_raises(ArgumentError) { view.lc_list_group(role: "radiogroup") { "" } }.message)
    end

    test "variant: :plain drops the rows' panels" do
      group = render('<%= lc_list_group variant: :plain do %><%= lc_list_row "Wants to go" %><% end %>').at_css("ul")

      assert_equal %w[lc-list-group lc-list-group--plain], group["class"].split
      assert_equal %w[lc-list-group], render("<%= lc_list_group do %><% end %>").at_css("ul")["class"].split
      assert_raises(ArgumentError) { view.lc_list_group(variant: :inset) { "" } }
    end

    test "link_attributes: reach a titled row's link" do
      row = render('<%= lc_list_row("Lists", href: "/lists", link_attributes: { data: { turbo_frame: "_top" }, class: "font-bold" }) %>').at_css("[data-slot=list-row]")
      link = row.at_css("a[data-slot=list-item-link]")

      assert_equal "_top", link["data-turbo-frame"]
      assert_equal %w[lc-link lc-link--stretch font-bold], link["class"].split
      assert_nil row["data-turbo-frame"]
      assert_equal "_top", fragment(view.lc_list_item("Lists", link: "/lists", link_attributes: { data: { turbo_frame: "_top" } })).at_css("a")["data-turbo-frame"]
      assert_raises(ArgumentError) { view.lc_list_row("Lists", link_attributes: { data: { turbo_frame: "_top" } }) }
      assert_raises(ArgumentError) { view.lc_list_row(href: "/lists", link_attributes: { data: { turbo_frame: "_top" } }) { "Lists" } }
      assert_raises(ArgumentError) { view.lc_list_item("Lists", link_attributes: { rel: "nofollow" }) }
    end

    test "a row outside a group is not a list item, and neither is a row inside a row" do
      assert_equal "div", fragment(view.lc_list_row("Passkey")).children.first.name
      nested = render('<%= lc_list_group do %><%= lc_list_row do %><%= lc_list_row "Inner" %><% end %><% end %>')
      assert_equal 1, nested.css("li").size
    end

    test "a titled row with href: links its title over the row and keeps its own controls" do
      row = render('<%= lc_list_row("Laptop", subtitle: "Signed in today", href: "/devices/1") do %><button>Sign out</button><% end %>').at_css("[data-slot=list-row]")
      link = row.at_css("[data-slot=list-item-title] a[data-slot=list-item-link]")

      assert_equal "div", row.name
      assert_equal %w[/devices/1 Laptop], [ link["href"], link.text ]
      assert_includes link["class"].split, "lc-link--stretch"
      assert_equal "Sign out", row.at_css("button").text
      assert_raises(ArgumentError) { view.lc_list_row(href: "/x", as: :label) { "" } }
    end

    test "padding: :none drops the row's padding, and the removed options say what replaced them" do
      assert_equal %w[lc-list-row lc-list-row--padding-none], fragment(view.lc_list_row(padding: :none) { "" }).at_css("div")["class"].split
      assert_equal %w[lc-list-row lc-list-row--padding-sm], fragment(view.lc_list_row(padding: :sm) { "" }).at_css("div")["class"].split
      assert_equal %w[lc-list-row lc-list-row--padding-lg], fragment(view.lc_list_row(padding: :lg) { "" }).at_css("div")["class"].split
      assert_equal %w[lc-list-row], fragment(view.lc_list_row(padding: :md) { "" }).at_css("div")["class"].split
      assert_raises(ArgumentError) { view.lc_list_row(padded: false) { "" } }
      assert_raises(ArgumentError) { view.lc_list_row("A", choice: :radio) }
      assert_raises(ArgumentError) { view.lc_list_field("A", surface: false) { "" } }
    end

    test "a list choice is a label around a hidden radio with a trailing check" do
      html = render('<%= lc_list_group do %><%= lc_list_choice "A friend", subtitle: "Word of mouth", name: "heard", value: "friend", checked: true, disabled: true, input_attributes: { data: { action: "form#save" } }, id: "friend-row" %><% end %>')
      row = html.at_css("li > label#friend-row[data-slot=list-row]")
      input = row.at_css("input[type=radio]")

      assert_equal %w[lc-list-row lc-list-choice], row["class"].split
      assert_equal %w[heard friend lc-sr-only form#save], [ input["name"], input["value"], input["class"], input["data-action"] ]
      assert input.key?("checked") && input.key?("disabled")
      assert_nil row["disabled"]
      assert_equal [ "A friend", "Word of mouth" ], [ row.at_css("[data-slot=list-item-title]").text, row.at_css("[data-slot=list-item-subtitle]").text ]
      assert_equal "true", row.at_css("svg[data-slot=list-choice-check]")["aria-hidden"]

      custom = render('<%= lc_list_choice(name: "tags[]", value: "a", type: :checkbox) do %><b>Alpha</b><% end %>').at_css("label")
      assert_equal "checkbox", custom.at_css("input")["type"]
      assert_equal "Alpha", custom.at_css("b").text
      assert_raises(ArgumentError) { view.lc_list_choice("A", name: "x", value: nil) }
      assert_raises(ArgumentError) { view.lc_list_choice(name: "x", value: "a") }
      assert_raises(ArgumentError) { view.lc_list_choice("A", name: "x", value: "a") { "B" } }
      assert_raises(ArgumentError) { view.lc_list_choice("A", name: "x", value: "a", type: :switch) }
    end

    test "list items lay out a row inside your own element" do
      item = fragment(view.lc_list_item("Delete account", icon: "trash", as: :button, type: "button", class: "w-full")).at_css("button[data-slot=list-item]")

      assert_equal %w[lc-list-item w-full], item["class"].split
      assert_equal "Delete account", item.at_css("[data-slot=list-item-text] > [data-slot=list-item-title]").text
      assert item.at_css("[data-slot=list-item-icon] svg")
      assert_raises(ArgumentError) { view.lc_list_item("") }
    end

    test "tone: :destructive marks the row or item that deletes or leaves" do
      item = fragment(view.lc_list_item("Delete account", tone: :destructive, as: :button)).at_css("button")
      row = render('<%= lc_list_row("Leave group", tone: :destructive, href: "/leave") %>').at_css(".lc-list-row")
      bare = render('<%= lc_list_row(tone: :destructive) { "Leave" } %>').at_css(".lc-list-row")

      assert_equal %w[lc-list-item lc-list-item--destructive], item["class"].split
      assert_equal "button", item["type"]
      assert_includes row["class"].split, "lc-list-item--destructive"
      assert_includes bare["class"].split, "lc-list-row--destructive"
      assert_raises(ArgumentError) { view.lc_list_item("x", tone: :warning) }
    end

    test "collapsible: true makes a titled row a disclosure whose block opens below it" do
      row = render('<%= lc_list_group do %><%= lc_list_row("Other devices", subtitle: "2", icon: "device-phone-mobile", collapsible: true, open: true) do %><p>List</p><% end %><% end %>').at_css("li > details")

      assert_equal %w[lc-list-row lc-list-row--padding-none lc-collapsible], row["class"].split
      assert row.key?("open")
      assert_nil row["data-controller"]
      summary = row.at_css("> summary.lc-list-item")
      assert_equal "Other devices", summary.at_css("[data-slot=list-item-title]").text
      assert summary.at_css("> svg[data-slot=collapsible-indicator]")
      assert_equal "List", row.at_css("> [data-slot=collapsible-content] > p").text
      assert_raises(ArgumentError) { view.lc_list_row(collapsible: true) { "" } }
      assert_raises(ArgumentError) { view.lc_list_row("x", collapsible: true, href: "/x") }
      assert_raises(ArgumentError) { view.lc_list_row("x", open: true) }
    end

    test "list fields label one control, or name a group of controls with a legend" do
      field = render('<%= lc_list_group do %><%= lc_list_field "Note", icon: "pencil", id: "note" do %><%= lc_input variant: :plain, id: "note", name: "note" %><% end %><% end %>').at_css("li > [data-slot=list-field]")
      assert_equal %w[lc-list-row lc-list-field], field["class"].split
      label = field.at_css("[data-slot=list-field-grid] > label[for=note][data-slot=list-field-label]")
      assert label.at_css("svg[aria-hidden=true]")
      assert_equal "Note", label.at_css("[data-slot=list-field-text]").text
      assert_equal %w[lc-input lc-input--plain], field.at_css("input#note")["class"].split

      group = render('<%= lc_list_field "Paid by", icon: "user", as: :fieldset do %><div>chips</div><% end %>').at_css("fieldset")
      assert_equal "Paid by", group.at_css("legend.lc-sr-only").text
      assert_equal "true", group.at_css("[data-slot=list-field-label]")["aria-hidden"]

      plain = render('<%= lc_list_field "Split", as: :span, variant: :plain do %>x<% end %>').at_css("span[data-slot=list-field]")
      assert_equal "lc-list-field", plain["class"]
      assert_equal "span", plain.at_css("[data-slot=list-field-grid]").name
      assert_raises(ArgumentError) { view.lc_list_field("Paid by", id: "x", as: :fieldset) { "" } }
      assert_raises(ArgumentError) { view.lc_list_field("Paid by", as: :label) { "" } }
    end

    test "a row link is a link with href and a button without" do
      link = render('<%= lc_row_link("/people/1", class: "gap-3") do %>Alex<% end %>').at_css("a[data-slot=row-link]")
      button = render('<%= lc_row_link(data: { action: "sheet#open" }) do %>Alex<% end %>').at_css("button[data-slot=row-link]")

      assert_equal %w[/people/1 lc-row-link\ gap-3], [ link["href"], link["class"] ]
      assert_nil link["aria-current"]
      assert_equal %w[button sheet#open], [ button["type"], button["data-action"] ]
      assert_nil button["aria-pressed"]
      assert_raises(ArgumentError) { view.lc_row_link("/x", as: :button) { "" } }
      assert_raises(ArgumentError) { view.lc_row_link(as: :a) { "" } }
      assert_raises(ArgumentError) { view.lc_row_link(as: :div) { "" } }
      assert_raises(ArgumentError) { view.lc_row_link("/x") }
    end

    test "bleed: true pulls a row link out by its own padding" do
      link = render('<%= lc_row_link("/people/1", bleed: true) do %>Alex<% end %>').at_css("a")

      assert_equal %w[lc-row-link lc-row-link--bleed], link["class"].split
      assert_raises(ArgumentError) { view.lc_row_link("/x", bleed: :yes) { "" } }
    end

    test "a row link says which row is chosen: current: on a link, pressed: on a button" do
      state = ->(*arguments, **options) { fragment(view.lc_row_link(*arguments, **options) { "Row" }).children.first }

      assert_equal "true", state.("/a", current: true)["aria-current"]
      assert_equal "page", state.("/a", current: :page)["aria-current"]
      assert_equal %w[true false], [ state.(pressed: true)["aria-pressed"], state.(pressed: false)["aria-pressed"] ]
      assert_nil state.(as: :label)["aria-pressed"]
      assert_raises(ArgumentError) { state.(current: true) }
      assert_raises(ArgumentError) { state.("/a", pressed: true) }
      assert_raises(ArgumentError) { state.("/a", current: :location) }
      assert_raises(ArgumentError) { state.("/a", picked: true) }
    end

    test "a row link's current: :auto marks the page the reader is on" do
      controller = ApplicationController.new
      controller.request = ActionDispatch::TestRequest.create("PATH_INFO" => "/members")
      rows = fragment(controller.view_context.render(inline: '<%= lc_row_link("/members", current: :auto) { "A" } %><%= lc_row_link("/plans", current: :auto) { "B" } %>')).css("a")

      assert_equal [ "page", nil ], rows.map { it["aria-current"] }
    end
  end
end
