require "test_helper"

module Lostcoords::Ui
  class ListGroupTest < HelperTest
    test "list sections hold a heading, the rows and a footnote" do
      html = render(<<~ERB)
        <%= lc_list_section "Security", id: "security", footnote: "Sign-in methods", level: 3, class: "scroll-mt-22" do %>
          <%= lc_list_group do %>
            <%= lc_list_row "Passkey", subtitle: "Not set up", icon: "key" do %><button>Add</button><% end %>
            <%= lc_list_row "Apple", icon: tag.svg(data: { test: "logo" }), as: :label %>
            <%= lc_list_row class: "grid" do %>Free<% end %>
            <%= lc_list_row "Docs", href: "/docs" %>
          <% end %>
        <% end %>
      ERB
      section = html.at_css("section#security[data-slot=list-section]")
      assert_equal "security-heading", section["aria-labelledby"]
      assert_includes section["class"].split, "scroll-mt-22"
      assert_equal "Security", section.at_css("h3#security-heading").text
      assert_equal "Sign-in methods", section.at_css("[data-slot=list-footnote]").text
      rows = section.css("[data-slot=list-group] > [data-slot=list-row]")
      assert_equal %w[div label div a], rows.map(&:name)
      assert rows.all? { it["class"].split.include?("lc-list-row") }
      passkey = rows.first
      assert_equal "Passkey", passkey.at_css("[data-slot=list-title]").text
      assert_equal "Not set up", passkey.at_css("[data-slot=list-subtitle]").text
      assert_equal "true", passkey.at_css("[data-slot=list-icon]")["aria-hidden"]
      assert_equal "Add", passkey.element_children.last.text, "the block trails the text"
      assert rows[1].at_css("[data-slot=list-icon] svg[data-test=logo]")
      assert_nil rows[1].at_css("[data-slot=list-subtitle]")
      assert_includes rows[2]["class"].split, "grid"
      assert_nil rows[2].at_css("[data-slot=list-text]"), "without a title the block is the whole row"
      assert_equal "/docs", rows[3]["href"]
    end

    test "a linked li or div row links its title over the row and keeps its own controls above it" do
      row = render('<%= lc_list_row "primary", subtitle: "app.localhost", href: "/logs", as: :li do %><button>Stop</button><% end %>').at_css("li[data-slot=list-row]")
      assert_nil row["href"]
      link = row.at_css("[data-slot=list-title] > a[data-slot=list-link]")
      assert_equal "/logs", link["href"]
      assert_equal "primary", link.text
      classes = row["class"].split
      assert_includes classes, "relative"
      assert_includes classes, "hover:bg-accent"
      assert link["class"].split.include?("after:inset-0"), "the link covers the row"
      assert classes.any? { it.end_with?("]:z-raised") && it.include?(":not([data-slot=list-link])") }, "controls sit above the link"
      assert_equal "Stop", row.at_css("button").text
      div = render('<%= lc_list_row "Docs", href: "/docs", as: :div %>').at_css("div[data-slot=list-row]")
      assert div.at_css("a[data-slot=list-link][href='/docs']")
    end

    test "list items lay out a row inside your own element" do
      item = render('<%= lc_list_item "Other devices", subtitle: "2 devices", icon: "device-phone-mobile", as: :summary do %><span>v</span><% end %>').at_css("summary[data-slot=list-item]")
      assert_equal %w[list-icon list-text], item.element_children.first(2).map { it["data-slot"] }
      unpadded = render('<%= lc_list_row padded: false do %><%= lc_list_item "Delete", as: :button %><% end %>').at_css("[data-slot=list-row]")
      assert_not_includes unpadded["class"].split, "px-content"
      assert unpadded.at_css("button[data-slot=list-item]")
    end

    test "the list group rounds its shown ends, whatever they are" do
      group = render('<%= lc_list_group do %><details>More</details><%= lc_list_row "Row" %><% end %>').at_css("[data-slot=list-group]")
      classes = group["class"].split
      assert_includes classes, "[&>:not([hidden]):not(:not([hidden])~*)]:rounded-t-3xl"
      assert_includes classes, "[&>:not([hidden]):not(:has(~:not([hidden])))]:rounded-b-3xl"
      assert_not_includes group.at_css("[data-slot=list-row]")["class"].split, "first:rounded-t-3xl"
    end

    test "a choice row is a label around a hidden radio with a trailing check" do
      row = render('<%= lc_list_row "A friend", choice: :radio, name: :heard, value: "friend", checked: true, input: { required: true }, data: { test: "row" } %>').at_css("label[data-slot=list-row]")
      radio = row.at_css("input[type=radio]")
      assert_equal %w[heard friend], [ radio["name"], radio["value"] ]
      assert radio.key?("checked")
      assert radio.key?("required")
      assert_includes radio["class"].split, "sr-only"
      assert_equal "A friend", row.at_css("[data-slot=list-title]").text
      assert_equal "row", row["data-test"]
      assert_includes row["class"].split, "has-checked:bg-primary-soft"
      assert_equal "true", row.element_children.last["aria-hidden"], "the check trails the row"

      block = render('<%= lc_list_row choice: :radio, name: :into, value: "b", disabled: true do %><span>Ben</span><% end %>').at_css("label")
      refute block.at_css("input").key?("checked")
      assert block.at_css("input").key?("disabled")
      assert_equal "Ben", block.at_css("span").text
      assert_raises(ArgumentError) { view.lc_list_row("Row", choice: :checkbox, name: :x, value: "y") }
      assert_raises(ArgumentError) { view.lc_list_row("Row", choice: :radio, name: :x) }
      assert_raises(ArgumentError) { view.lc_list_row("Row", name: :x, value: "y") }
    end

    test "list rows reject unknown tags and links on other tags" do
      assert_raises(ArgumentError) { view.lc_list_row("Row", as: :span) }
      assert_raises(ArgumentError) { view.lc_list_row("Row", href: "/x", as: :label) }
      assert_raises(ArgumentError) { view.lc_list_row(href: "/x", as: :li) { "Row" } }
      assert_raises(ArgumentError) { view.lc_list_group(as: :ol) }
      assert_raises(ArgumentError) { view.lc_list_section("Heading", level: 7) }
      assert_raises(ArgumentError) { view.lc_list_section("") }
    end

    test "a row link without href is a button" do
      button = fragment(view.lc_row_link { "Ana" }).at_css("[data-slot=row-link]")
      assert_equal "button", button.name
      assert_equal "button", button["type"]
      assert_nil button["aria-pressed"], "an unpicked row link carries no pressed state"
      link = fragment(view.lc_row_link("/ana") { "Ana" }).at_css("a")
      assert_equal "/ana", link["href"]
      assert_equal "label", fragment(view.lc_row_link(as: :label) { "Ana" }).at_css("[data-slot=row-link]").name
      %i[div li span].each { |tag| assert_raises(ArgumentError, "#{tag} is not something to press") { view.lc_row_link(as: tag) { "Ana" } } }
      assert_raises(ArgumentError) { view.lc_row_link(as: :a) { "Ana" } }
      assert_raises(ArgumentError) { view.lc_row_link("/ana", as: :button) { "Ana" } }
    end

    test "a picked row link exposes its state" do
      button = fragment(view.lc_row_link(picked: true) { "Ana" }).at_css("button")
      assert_equal "true", button["aria-pressed"]
      assert_equal "false", fragment(view.lc_row_link(picked: false) { "Bob" }).at_css("button")["aria-pressed"], "the other rows of a set say they can be pressed"
      assert_nil fragment(view.lc_row_link("/bob", picked: false) { "Bob" }).at_css("a")["aria-current"]
      link = fragment(view.lc_row_link("/ana", picked: true) { "Ana" }).at_css("a")
      assert_equal "true", link["aria-current"]
      assert_nil link["data-picked"]
      page = fragment(view.lc_row_link("/ana", aria: { current: "page" }) { "Ana" }).at_css("a")
      assert_equal "page", page["aria-current"]
      classes = view.lc_row_link_class.split
      assert_includes classes, "aria-pressed:bg-primary-soft"
      assert_includes classes, "aria-[current]:not-aria-[current=false]:bg-primary-soft"
      assert classes.none? { it.start_with?("data-picked") }, "the fill keys off the exposed state"
      assert_raises(ArgumentError) { view.lc_row_link(as: :label, picked: true) { "Ana" } }
    end

    test "list fields label one control, or name a group of controls with a legend" do
      field = render('<%= lc_list_field "Note", icon: "pencil", id: "note" do %><%= lc_input plain: true, id: "note", name: "note" %><% end %>').at_css("[data-slot=list-field]")
      assert_includes field["class"].split, "lc-list-row"
      label = field.at_css("label[for=note]")
      assert label.at_css("svg[aria-hidden=true]")
      assert_equal "Note", label.at_css("[data-slot=list-field-text]").text
      input = field.at_css("input#note")
      assert_equal "true", input["data-plain"]
      refute_includes input["class"].split, "h-control-md"

      group = render('<%= lc_list_field "Paid by", icon: "user", as: :fieldset do %><div>chips</div><% end %>').at_css("fieldset")
      assert_equal "Paid by", group.at_css("legend.sr-only").text
      assert_equal "true", group.at_css("[data-slot=list-field-label]")["aria-hidden"]

      inline = render('<%= lc_list_field "Split", as: :span, surface: false do %>Equal<% end %>').at_css("span[data-slot=list-field]")
      refute_includes inline["class"].split, "lc-list-row"
      assert_nil view.lc_input(name: "q")[/data-plain/]
      assert_raises(ArgumentError) { view.lc_list_field("Paid by", id: "x", as: :fieldset) }
      assert_raises(ArgumentError) { view.lc_list_field("Row", as: :li) }
    end

    test "a row link is an anchor with an inset ring and no pressed state" do
      link = fragment(view.lc_row_link("/ana", id: "ana", data: { turbo_frame: "member" }) { view.tag.span("Ana") }).at_css("a#ana[data-slot=row-link]")
      assert_equal "/ana", link["href"]
      assert_equal "Ana", link.at_css("span").text
      assert_equal "member", link["data-turbo-frame"]
      assert_includes link["class"].split, "focus-visible:lc-focus-ring-inset"
      assert_nil link["type"]
      assert_nil link["aria-pressed"]
      assert_nil link["aria-current"]
    end

    test "lc_row_link_class merges the caller's classes" do
      classes = view.lc_row_link_class(extra: "w-full p-0").split
      assert_includes classes, "w-full"
      assert_includes classes, "p-0"
      assert_not_includes classes, "p-related"
      link = fragment(view.lc_row_link("/ana", class: "w-full p-0") { "Ana" }).at_css("a")
      assert_equal classes, link["class"].split
    end
  end
end
