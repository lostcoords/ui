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
      assert_equal %w[Aiko Ben Chiara], items.map { |item| item.at_css("[data-slot=list-item-title]").text }
      assert_equal "Owner", items[0].at_css("[data-slot=list-item-subtitle]").text
      assert items[1].at_css("[data-slot=badge]")
      assert_equal "editor", items[2]["data-role"]
    end

    test "drag: :row tells the controller the whole row drags; the handle stays" do
      root = reorder(drag: :row).at_css("div#members")

      assert_equal "row", root["data-lc-reorder-drag-value"]
      assert_equal 3, root.css("button[data-slot=reorder-handle]").size
      assert_nil reorder.at_css("div#members")["data-lc-reorder-drag-value"]
      assert_raises(ArgumentError) { reorder(drag: :anywhere) }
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

    test "url: sends the order from the list's own form, which every hidden field names, so the list needs no form around it" do
      root = reorder(url: "/groups/7/member_order").at_css(".lc-reorder")
      form = root.at_css("> form#members-form[data-slot=reorder-form]")

      assert_equal [ "/groups/7/member_order", "post", "patch", "hidden" ], [ form["action"], form["method"], form.at_css("input[name=_method]")["value"], form["hidden"] ]
      assert_equal %w[members-form] * 3, root.css("input[data-slot=reorder-value]").map { |input| input["form"] }
      assert_equal "true", root["data-lc-reorder-submit-value"]
      assert_equal "put", reorder(url: "/x", method: :put).at_css("form input[name=_method]")["value"]
      assert_nil reorder.at_css("form"), "without url: the form around the list sends the order"
      assert_raises(ArgumentError) { view.lc_reorder(id: "x", label: "X", url: "/x") { |list| list.item("A", value: 1) } }
    end

    test "form_attributes: land on the url: form" do
      form = reorder(url: "/x", form_attributes: { data: { turbo_frame: "_top" }, class: "mine" }).at_css("form#members-form")

      assert_equal [ "_top", "hidden", "mine" ], [ form["data-turbo-frame"], form["hidden"], form["class"] ]
      assert_equal "reorder-form", form["data-slot"]
    end

    test "variant: :plain has no list group and no list row around the rows" do
      root = reorder(variant: :plain).at_css(".lc-reorder")

      assert_includes root["class"], "lc-reorder--plain"
      assert_nil root.at_css("ul.lc-list-group")
      assert_nil root.at_css("[data-slot=list-row]")
      assert_equal 3, root.css("li[data-slot=reorder-item] > [data-slot=list-item]").size
      assert_equal 3, root.css("[data-slot=reorder-handle]").size
    end

    test "draggable: false is an item marked data-fixed, its handle hidden by the kit's CSS, and the first handle is the Tab stop" do
      root = fragment(view.lc_reorder(id: "m", label: "M", name: "ids[]") do |list|
        view.safe_join([ list.item("Fixed", value: 1, draggable: false), list.item("Free", value: 2), list.item("Free too", value: 3) ])
      end)

      assert_equal [ true, nil, nil ], root.css("li").map { |item| item["data-fixed"] ? true : nil }
      assert_equal [ 1, 3 ], root.css("li").map { |item| item.css("[data-slot=reorder-handle]").size }.then { |counts| [ counts.first, counts.sum ] }
      assert_equal %w[1 2 3], root.css("input[data-slot=reorder-value]").map { |input| input["value"] }
      assert fragment(view.lc_reorder(id: "x", label: "X") { |list| list.item("A", value: 1, draggable: false) { list.handle } }).at_css("li[data-fixed] [data-slot=reorder-handle]")
    end

    test "an item whose block places list.handle is the caller's own row, which can hold a form" do
      html = fragment(view.lc_reorder(id: "members", label: "Members", name: "ids[]", url: "/order") do |list|
        list.item("Aiko", value: 1) { view.safe_join([ view.tag.span("Aiko"), view.form_with(url: "/members/1", method: :patch) { "" }, list.handle(class: "order-first") ]) }
      end)
      item = html.at_css("li[data-slot=reorder-item]")
      row = item.at_css("> .lc-list-row")

      assert_equal [ "Aiko", "Aiko" ], [ item["data-lc-reorder-title"], row.at_css("span").text ]
      assert row.at_css("> form[action='/members/1']"), "a row's own form, not inside the order's"
      handle = row.at_css("> button[data-slot=reorder-handle]")
      assert_equal [ "Move Aiko", "0", "members-instructions" ], [ handle["aria-label"], handle["tabindex"], handle["aria-describedby"] ]
      assert_includes handle["class"], "order-first"
      assert_nil item.at_css("[data-slot=list-item]"), "the caller's row, not a list item"
      assert_equal 1, item.css("[data-slot=reorder-handle]").size
      assert_equal "1", item.at_css("> input[data-slot=reorder-value]")["value"]
      assert_raises(ArgumentError) { view.lc_reorder(id: "x", label: "X") { |list| list.handle } }
    end

    test "orientation: :horizontal lays chips along a line, each its handle and title" do
      root = reorder(orientation: :horizontal).at_css(".lc-reorder")
      chips = root.css("li > [data-slot=reorder-chip]")

      assert_equal %w[lc-reorder lc-reorder--horizontal], root["class"].split
      assert_equal "horizontal", root["data-lc-reorder-orientation-value"]
      assert_nil root.at_css("ul")["class"], "a line of chips, not a list group"
      assert_equal %w[Aiko Ben Chiara], chips.map { |chip| chip.at_css("[data-slot=list-item-title]").text }
      assert chips.all? { |chip| chip.element_children.first["data-slot"] == "reorder-handle" }
      assert_nil reorder.at_css(".lc-reorder")["data-lc-reorder-orientation-value"]
    end

    test "a list inside another's row keeps its own handles, fields and Tab stop" do
      html = fragment(view.lc_reorder(id: "dictionaries", label: "Dictionaries", name: "sources[]") do |list|
        list.item("Jitendex", value: "jitendex") do
          view.lc_reorder(id: "jitendex-languages", label: "Languages", name: "languages[]", orientation: :horizontal) do |inner|
            view.safe_join([ inner.item("English", value: "en"), inner.item("French", value: "fr") ])
          end
        end
      end)
      outer = html.at_css("#dictionaries")
      inner = outer.at_css("#jitendex-languages")

      assert_equal %w[0 -1], inner.css("[data-slot=reorder-handle]").map { |handle| handle["tabindex"] }
      assert_equal "jitendex-languages-instructions", inner.at_css("[data-slot=reorder-handle]")["aria-describedby"]
      own = outer.css("[data-slot=reorder-handle]") - inner.css("[data-slot=reorder-handle]")
      assert_equal [ "Move Jitendex" ], own.map { |handle| handle["aria-label"] }
      assert_equal %w[en fr], inner.css("input[name='languages[]']").map { |input| input["value"] }
    end

    test "without name: the rows carry no field, and every item needs a value" do
      html = fragment(view.lc_reorder(id: "x", label: "X") { |list| list.item("A", value: 1) })

      assert_nil html.at_css("input")
      assert_raises(ArgumentError) { view.lc_reorder(id: "x", label: "X") { |list| list.item("A") } }
      assert_raises(ArgumentError) { view.lc_reorder(label: "X") }
    end
  end
end
