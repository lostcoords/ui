require "test_helper"

module Lostcoords::Ui
  class ReorderTest < HelperTest
    def reorder(**options)
      fragment(view.lc_reorder(id: "members", label: "Members", name: "member_ids[]", **options) do |list|
        view.safe_join([
          list.item("Aiko", value: 1, subtitle: "Owner"),
          list.item("Ben", value: 2) { view.lc_badge("New") },
          list.item("Chiara", value: 3, data: { role: "editor" })
        ])
      end)
    end

    test "a reorder list is a list group of rows, each with a handle and a hidden field that carries the order" do
      root = reorder.at_css("div#members.lc-reorder[data-controller=lc-reorder]")
      list = root.at_css("ul.lc-list-group[data-slot=reorder-list]")
      items = list.css("> li[data-slot=reorder-item]")

      assert_equal %w[list Members], [ list["role"], list["aria-label"] ]
      assert_includes list["data-action"], "pointerdown->lc-reorder#grab"
      assert_equal %w[1 2 3], items.map { |item| item.at_css("input[type=hidden][name='member_ids[]']")["value"] }
      assert_equal %w[Aiko Ben Chiara], items.map { |item| item.at_css("[data-slot=list-title]").text }
      assert_equal "Owner", items[0].at_css("[data-slot=list-subtitle]").text
      assert items[1].at_css("[data-slot=badge]")
      assert_equal "editor", items[2]["data-role"]
    end

    test "each handle is named by its row and described by the instructions, one Tab stop for all" do
      root = reorder
      handles = root.css("button[data-slot=reorder-handle]")

      assert_equal [ "Move Aiko", "Move Ben", "Move Chiara" ], handles.map { |handle| handle["aria-label"] }
      assert_equal %w[0 -1 -1], handles.map { |handle| handle["tabindex"] }
      assert handles.all? { |handle| handle["aria-describedby"] == "members-instructions" && handle["type"] == "button" }
      instructions = root.at_css("p#members-instructions[hidden]")
      assert_match(/Space/, instructions.text)
      assert_equal "status", root.at_css("[data-slot=reorder-status]")["role"]
    end

    test "the announcements translate, keep their placeholders for the controller, and submit: is a value" do
      root = I18n.with_locale(:es) { reorder(submit: true) }.at_css(".lc-reorder")

      assert_equal "%{item} movido a la posición %{position} de %{count}.", root["data-lc-reorder-moved-value"]
      assert_equal "true", root["data-lc-reorder-submit-value"]
      assert_nil reorder.at_css(".lc-reorder")["data-lc-reorder-submit-value"]
      assert_equal "Mover Aiko", I18n.with_locale(:es) { reorder }.at_css("[data-slot=reorder-handle]")["aria-label"]
    end

    test "without name: the rows carry no field, and every item needs a value" do
      html = fragment(view.lc_reorder(id: "x", label: "X") { |list| list.item("A", value: 1) })

      assert_nil html.at_css("input")
      assert_raises(ArgumentError) { view.lc_reorder(id: "x", label: "X") { |list| list.item("A") } }
      assert_raises(ArgumentError) { view.lc_reorder(label: "X") }
    end
  end
end
