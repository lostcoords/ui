require "test_helper"

module Lostcoords::Ui
  class ButtonTest < HelperTest
    test "buttons are escaped native controls and accept normal attributes" do
      button = fragment(view.lc_button("<Save>", disabled: true, name: "intent", value: "save", class: [ "px-9", { "w-full" => true } ], data: { controller: "save", action: "click->save#run" }, aria: { describedby: "hint" })).at_css("button")

      assert_equal "button", button["type"]
      assert_equal "<Save>", button.text
      assert_nil button.at_css("save")
      assert_equal "disabled", button["disabled"]
      assert_equal "intent", button["name"]
      assert_equal "save", button["value"]
      assert_includes button["class"].split, "px-9"
      assert_not_includes button["class"].split, "px-5"
      assert_includes button["class"].split, "w-full"
      assert_equal "save", button["data-controller"]
      assert_equal "click->save#run", button["data-action"]
      assert_equal "hint", button["aria-describedby"]
    end

    test "button icons are decorative and their position sets the optical spacing contract" do
      button = fragment(view.lc_button("Create", icon: "plus")).at_css("button")
      assert_equal "inline-start", button.at_css("svg")["data-icon"]
      assert_equal "true", button.at_css("svg")["aria-hidden"]
      assert_equal "svg", button.element_children.first.name
      assert_equal "Create", button.text.strip

      link = fragment(view.lc_button_link_to("Next", "/next", icon: "arrow-right", icon_position: :end)).at_css("a")
      assert_equal "inline-end", link.element_children.last["data-icon"]
      assert_equal "/next", link["href"]
      html = view.lc_button(icon: "plus") { view.tag.strong("Create") }
      assert_equal "Create", fragment(html).at_css("button strong").text
      assert_raises(ArgumentError) { view.lc_button("Create", icon: "plus", icon_position: :left) }
    end

    test "button blocks preserve markup and explicit submit type" do
      html = view.lc_button(type: "submit") { view.tag.strong("Save") }
      assert_equal "Save", fragment(html).at_css('button[type="submit"] strong').text
    end

    test "a span button keeps the look without being a control" do
      span = fragment(view.lc_button("Browse", as: :span, size: :sm, aria: { hidden: true })).at_css("span")
      assert_equal view.lc_button_class(size: :sm), span["class"]
      assert_equal "true", span["aria-hidden"]
      assert_equal "button", span["data-slot"]
      assert_nil span["type"]
      assert_raises(ArgumentError) { view.lc_button("Browse", as: :a) }
    end

    test "a button with expanded_icon keeps its label as the name and swaps in the icon while expanded" do
      button = fragment(view.lc_button("Add", icon: "plus", expanded_icon: "x-mark", size: :sm, class: "group/add", aria: { expanded: false })).at_css("button")
      label = button.at_css("[data-slot=button-label]")
      assert_equal "Add", label.text.strip
      assert label.at_css("svg[data-icon=inline-start]")
      swap = button.at_css("svg[data-slot=button-expanded-icon]")
      assert_equal "true", swap["aria-hidden"]
      assert_includes button["class"].split, "[&>[data-slot=button-expanded-icon]]:hidden"
      assert_includes button["class"].split, "aria-expanded:[&>[data-slot=button-label]]:sr-only"
      assert_includes button["class"].split, "group/add"
    end

    test "button links preserve native navigation and block forms" do
      link = fragment(view.lc_button_link_to("Read", "/guide", target: "_blank", rel: "noopener")).at_css("a")
      assert_equal "/guide", link["href"]
      assert_equal "_blank", link["target"]
      assert_nil link["type"]

      html = view.lc_button_link_to("/guide") { view.tag.em("Guide") }
      assert_equal "Guide", fragment(html).at_css('a[href="/guide"] em').text
      assert_raises(ArgumentError) { view.lc_button_link_to("Read", "/guide", disabled: true) }
      assert_raises(ArgumentError) { view.lc_button_link_to("Read", "/guide", "disabled" => true) }
    end

    test "button_to preserves form HTTP and CSRF behavior" do
      view.define_singleton_method(:protect_against_forgery?) { true }
      view.define_singleton_method(:form_authenticity_token) { |**| "csrf-token" }
      view.define_singleton_method(:request_forgery_protection_token) { :authenticity_token }

      html = view.lc_button_to("Delete", "/entries/1", method: :delete, params: { return_to: "/entries" }, form: { data: { turbo_confirm: "Delete?" } }, class: "w-full")
      form = fragment(html).at_css("form")
      assert_equal "/entries/1", form["action"]
      assert_equal "post", form["method"]
      assert_equal "Delete?", form["data-turbo-confirm"]
      assert_equal "delete", form.at_css('input[name="_method"]')["value"]
      assert_equal "csrf-token", form.at_css('input[name="authenticity_token"]')["value"]
      assert_equal "/entries", form.at_css('input[name="return_to"]')["value"]
      assert_equal "submit", form.at_css("button")["type"]
      assert_includes form.at_css("button")["class"].split, "w-full"

      html = view.lc_button_to("/entries", method: :post) { view.tag.strong("Create") }
      assert_equal "Create", fragment(html).at_css('form[action="/entries"] button strong').text
    end

    test "icon buttons have accessible names and decorative icons" do
      button = fragment(view.lc_icon_button("Close", icon: "x-mark")).at_css("button")
      assert_equal "button", button["type"]
      assert_equal "Close", button["aria-label"]
      assert_equal "true", button.at_css("svg")["aria-hidden"]
      assert_raises(ArgumentError) { view.lc_icon_button("  ", icon: "x-mark") }
      assert_raises(ArgumentError) { view.lc_icon_button(nil, icon: "x-mark") }
      assert_raises(ArgumentError) { view.lc_icon_button("Close", icon: "x-mark", aria: { label: "" }) }
      assert_raises(ArgumentError) { view.lc_icon_button("Close", icon: "x-mark", "aria-label": "") }
      assert_raises(ArgumentError) { view.lc_icon_button("Close", icon: "x-mark", shape: :missing) }
    end

    test "a destructive tone recolours a variant without changing its emphasis" do
      ghost = fragment(view.lc_button("Revoke", variant: :ghost, tone: "destructive")).at_css("button")
      classes = ghost["class"].split
      assert_equal "destructive", ghost["data-tone"]
      assert_includes classes, "bg-transparent"
      assert_includes classes, "text-destructive"
      assert_not_includes classes, "text-muted-foreground"

      solid = view.lc_button_class(tone: :destructive).split
      assert_includes solid, "[--lc-button-bg:color-mix(in_oklab,var(--destructive)_60%,black)]"
      assert_not_includes solid, "[--lc-button-bg:var(--primary)]"
      assert_nil fragment(view.lc_button("Save")).at_css("button")["data-tone"]

      assert_equal "destructive", fragment(view.lc_button_link_to("Sign out", "/session", variant: :outline, tone: :destructive)).at_css("a")["data-tone"]
      assert_includes fragment(view.lc_button_to("Delete", "/entries/1", method: :delete, variant: :secondary, tone: :destructive)).at_css("button")["class"].split, "text-destructive"
      ButtonHelper::BUTTON_VARIANTS.each_key { |variant| assert view.lc_button_class(variant: variant, tone: :destructive) }
      assert_raises(ArgumentError) { view.lc_button("Save", tone: :warning) }
    end

    test "select triggers show a value, name what it is and declare what they open" do
      trigger = fragment(view.lc_select_trigger("<EUR>", label: "Currency", popup: :menu, size: :sm, block: true)).at_css("button")
      assert_equal "button", trigger["type"]
      assert_equal "select-trigger", trigger["data-slot"]
      assert_equal "filled", trigger["data-variant"]
      assert_equal "menu", trigger["aria-haspopup"]
      assert_equal "false", trigger["aria-expanded"]
      assert_nil trigger["aria-pressed"]
      assert_equal "Currency: <EUR>", trigger.text
      assert_equal "Currency: ", trigger.at_css("span.sr-only").text
      assert_equal "<EUR>", trigger.at_css("span.truncate").text
      chevron = trigger.element_children.last
      assert_equal "inline-end", chevron["data-icon"]
      assert_equal "true", chevron["aria-hidden"]
      classes = trigger["class"].split
      assert_includes classes, "justify-start"
      assert_includes classes, "h-control-sm"
      assert_includes classes, "w-full"
      assert_includes classes, "text-label"

      dialog = fragment(view.lc_select_trigger(label: "Currency", popup: :dialog) { view.tag.strong("JPY") }).at_css("button")
      assert_equal "dialog", dialog["aria-haspopup"]
      assert_nil dialog["aria-expanded"], "a dialog's opener keeps aria-expanded, if it has one"
      assert_equal %w[span span svg], dialog.element_children.map(&:name)
      assert_equal "JPY", dialog.at_css("span.contents > strong").text

      assert_raises(ArgumentError) { view.lc_select_trigger("All", label: "Member", popup: :menu, size: :xl) }
      assert_raises(ArgumentError) { view.lc_select_trigger("All", popup: :menu) }
      assert_raises(ArgumentError) { view.lc_select_trigger("All", label: "Member") }
      assert_raises(ArgumentError) { view.lc_select_trigger("All", label: "Member", popup: :tooltip) }
      assert_raises(ArgumentError, "the kit renders no listbox yet") { view.lc_select_trigger("All", label: "Member", popup: :listbox) }
      assert_raises(ArgumentError) { view.lc_select_trigger("All", label: "", popup: :menu) }
      assert_raises(ArgumentError) { view.lc_select_trigger("All", label: "Member", popup: :menu, aria: { pressed: false }) }
      assert_raises(ArgumentError) { view.lc_select_trigger("All", label: "Member", popup: :menu, aria: { label: "All members" }) }
      assert_raises(ArgumentError) { view.lc_select_trigger("All", label: "Member", popup: :dialog, aria: { haspopup: "menu" }) }
    end

    test "select triggers come filled, as a field or as a ghost, and mark a picked filter" do
      filled = fragment(view.lc_select_trigger("EUR", label: "Currency", popup: :menu)).at_css("button")
      classes = filled["class"].split
      assert_includes classes, "border-transparent"
      assert_includes classes, "[--lc-button-bg:var(--secondary)]"
      assert_includes classes, "bg-(--lc-button-bg)"
      assert_not_includes classes, "border-input"
      assert classes.none? { |name| name.include?("primary)") && !name.start_with?("data-active:") }, "an open trigger never turns primary"

      field = fragment(view.lc_select_trigger("All", label: "Member", popup: :menu, variant: :field)).at_css("button")
      assert_equal "field", field["data-variant"]
      field_classes = field["class"].split
      assert_includes field_classes, "border-input"
      assert_includes field_classes, "rounded-xl"
      assert_includes field_classes, "text-base"
      FormHelper::FIELD_EDGE.split.each { |name| assert_includes field_classes, name, "a :field trigger has lc_input's edge, invalid and disabled states" }
      assert_includes field_classes, "aria-invalid:border-destructive"
      assert_includes field_classes, "lc-disabled:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]"
      FormHelper::FIELD_EDGE.split.each { |name| assert_includes view.lc_input_class.split, name }

      ghost = fragment(view.lc_select_trigger("English", label: "Language", popup: :menu, variant: :ghost, icon: "language")).at_css("button")
      assert_includes ghost["class"].split, "aria-expanded:bg-accent"
      assert_includes ghost["class"].split, "lc-enabled:hover:bg-accent"
      assert_equal "inline-start", ghost.at_css("svg")["data-icon"]

      picked = fragment(view.lc_select_trigger("May", label: "Period", popup: :menu, active: true)).at_css("button")
      assert_equal "true", picked["data-active"]
      assert_includes picked["class"].split, "forced-colors:data-active:border-[Highlight]"
      assert_includes ghost["class"].split, "forced-colors:data-active:border-[Highlight]"
      assert_raises(ArgumentError, "a :field trigger holds a form value, not a filter") { view.lc_select_trigger("May", label: "Period", popup: :menu, variant: :field, active: true) }
      assert_raises(ArgumentError) { view.lc_select_trigger("EUR", label: "Currency", popup: :menu, variant: :outline) }
    end

    test "inside lc_field a select trigger is named by the field's label and its value" do
      html = view.lc_field(label: "Currency", id: "currency", error: "Pick one") do |field|
        view.lc_select_trigger("EUR", popup: :menu, variant: :field, **field)
      end
      label = fragment(html).at_css("label")
      trigger = fragment(html).at_css("button")
      assert_equal "currency-label", label["id"]
      assert_equal "currency", label["for"]
      assert_equal "currency-label currency-value", trigger["aria-labelledby"]
      assert_equal "EUR", trigger.at_css("#currency-value").text
      assert_nil trigger.at_css("span.sr-only"), "the field's label replaces the hidden prefix"
      assert_equal "true", trigger["aria-invalid"]
      assert_equal "currency-error", trigger["aria-describedby"]

      flag = view.lc_field(label: "Currency", id: "cur") { |field| view.lc_select_trigger(popup: :dialog, **field) { view.tag.span("JPY") } }
      assert_equal "JPY", fragment(flag).at_css("#cur-value").text

      assert_raises(ArgumentError) { view.lc_field(label: "Currency", id: "c") { |field| view.lc_select_trigger("EUR", label: "Currency", popup: :menu, **field) } }
      other = view.lc_field(label: "Currency", id: "c2") { |field| view.lc_select_trigger("EUR", label: "Rate", popup: :menu, id: "rate") }
      assert_nil fragment(other).at_css("button")["aria-labelledby"], "a trigger with another id keeps its own name"
      assert_nil fragment(view.lc_select_trigger("EUR", label: "Currency", popup: :menu, id: "c2")).at_css("button")["aria-labelledby"]

      menu = view.lc_field(label: "Category", id: "category-trigger", error: "Pick one") do |field|
        view.lc_menu(id: "category", label: "Category") do |parts|
          parts.trigger(**field) { |attrs| view.lc_select_trigger("Food", popup: :menu, variant: :field, **attrs) }
          view.lc_menu_option("Food", checked: true)
        end
      end
      trigger = fragment(menu).at_css("button[data-slot=select-trigger]")
      assert_equal "category-trigger-label category-trigger-value", trigger["aria-labelledby"]
      assert_equal "category", trigger["aria-controls"]
      assert_equal "true", trigger["aria-invalid"]
      assert_equal "false", trigger["aria-expanded"]
    end

    test "split buttons join an action and a menu toggle into one pill for every variant and size" do
      ButtonHelper::BUTTON_VARIANTS.each_key do |variant|
        ButtonHelper::BUTTON_SIZES.each_key do |size|
          html = fragment(view.lc_split_button("Export", id: "export", variant: variant, size: size) { view.lc_menu_option("CSV") })
          action = html.at_css("[data-slot=split-button] > button[data-slot=button]")["class"].split
          toggle = html.at_css("[data-slot=split-button-toggle]")["class"].split
          assert_includes action, "rounded-e-none"
          assert_includes action, "border-e-0"
          assert_includes toggle, "rounded-s-none"
          assert_includes toggle, "w-control-#{size}"
          assert_includes toggle, "h-control-#{size}"
          assert_equal variant != :outline, toggle.include?("border-s-[color-mix(in_oklab,currentColor_24%,transparent)]"), variant
          [ action, toggle ].each { |part| assert_not_includes part, "motion-safe:not-disabled:hover:-translate-y-px" }
        end
      end
    end

    test "split buttons wire their toggle to a menu and keep caller hooks on each part" do
      html = fragment(view.lc_split_button("Add", id: "add", href: "/new", icon: "plus", menu_label: "More ways to add", block: true,
        class: "max-sm:hidden", data: { controller: "import" },
        action: { class: "hook-primary", data: { turbo_frame: "body" }, aria: { expanded: false } },
        toggle: { class: "hook-toggle", data: { action: "click->import#ready" } },
        menu: { class: "hook-menu" }) { view.lc_menu_option("Import a CSV") })

      wrapper = html.at_css("[data-slot=split-button]")
      assert_equal "lc-menu import", wrapper["data-controller"]
      assert_includes wrapper["class"].split, "w-full"
      assert_includes wrapper["class"].split, "max-sm:hidden"

      action = wrapper.at_css("a")
      assert_equal "/new", action["href"]
      assert_equal "body", action["data-turbo-frame"]
      assert_equal "false", action["aria-expanded"]
      assert_includes action["class"].split, "hook-primary"
      assert_equal "inline-start", action.at_css("svg")["data-icon"]

      toggle = wrapper.at_css("button[data-slot=split-button-toggle]")
      assert_equal "add-trigger", toggle["id"]
      assert_equal "More ways to add", toggle["aria-label"]
      assert_equal "menu", toggle["aria-haspopup"]
      assert_equal "false", toggle["aria-expanded"]
      assert_equal "add", toggle["aria-controls"]
      assert_equal "trigger", toggle["data-lc-menu-target"]
      assert_equal "click->import#ready lc-menu#toggle", toggle["data-action"]
      assert_includes toggle["class"].split, "hook-toggle"
      assert_equal "true", toggle.at_css("svg")["aria-hidden"]

      menu = wrapper.at_css("#add")
      assert_equal "menu", menu["role"]
      assert_equal "add-trigger", menu["aria-labelledby"]
      assert_equal "popover", menu["data-lc-menu-target"]
      assert_includes menu["class"].split, "hook-menu"
      assert_equal "Import a CSV", menu.at_css("[role=menuitem]").text.strip

      assert_equal "button", fragment(view.lc_split_button("Add", id: "b") { "" }).at_css("[data-slot=button]").name
      assert_raises(ArgumentError) { view.lc_split_button("Add", id: "") { "" } }
      assert_raises(ArgumentError) { view.lc_split_button("Add", id: "c", menu_label: " ") { "" } }
      assert_raises(ArgumentError) { view.lc_split_button("Add", id: "d", variant: :link) { "" } }
      assert_raises(ArgumentError) { view.lc_split_button("Add", id: "e", size: :xl) { "" } }
    end

    test "button class helpers use the same variants and defaults as rendered buttons" do
      %i[primary secondary outline ghost glass destructive].each do |variant|
        button = fragment(view.lc_button("Save", variant: variant)).at_css("button")
        assert_equal view.lc_button_class(variant: variant), button["class"], variant.to_s
      end
      assert_equal view.lc_button_class(variant: :primary), view.lc_button_class
      assert_raises(ArgumentError) { view.lc_button_class(variant: :missing) }
      assert_raises(ArgumentError) { view.lc_button_class(size: :missing) }
    end

    test "buttons expose slot, variant and size" do
      button = fragment(view.lc_button("Save", variant: :secondary, size: :sm)).at_css("button")
      assert_equal %w[button secondary sm], %w[data-slot data-variant data-size].map { button[it] }
    end

    test "icon buttons show their label as a tooltip, or describe themselves with other text" do
      plain = render('<%= lc_icon_button "Stop", icon: "stop" %>')
      assert_nil plain.at_css("[data-slot=tooltip]")
      label = render('<%= lc_icon_button "Stop", icon: "stop", tooltip: true %>')
      button = label.at_css("[data-slot=tooltip] > button[aria-label=Stop]")
      assert button
      assert_nil button["aria-describedby"]
      assert_equal "Stop", label.at_css("[data-slot=tooltip-content][aria-hidden=true]").text
      text = render('<%= lc_icon_button_link_to "Logs", "/logs", icon: "command-line", id: "logs", tooltip: "Open the logs" %>')
      link = text.at_css("[data-slot=tooltip] > a#logs")
      assert_equal "logs-tooltip", link["aria-describedby"]
      assert_equal "Open the logs", text.at_css("#logs-tooltip[role=tooltip]").text
      numbered = render('<%= lc_icon_button "A", icon: "stop", tooltip: "First" %><%= lc_icon_button "B", icon: "stop", tooltip: "Second" %>')
      ids = numbered.css("[role=tooltip]").map { it["id"] }
      assert_equal 2, ids.uniq.size
      assert_equal ids, numbered.css("button").map { it["aria-describedby"] }
      form = render('<%= lc_icon_button_to "Delete", "/x", icon: "trash", tooltip: true %>')
      assert form.at_css("[data-slot=tooltip] form button[aria-label=Delete]")
    end

    test "icon buttons take a button variant and tone" do
      quiet = fragment(view.lc_icon_button("Settings", icon: "cog-6-tooth")).at_css("button")
      assert_equal view.lc_icon_button_class(shape: :circle), quiet["class"]
      assert_nil quiet["data-variant"]

      delete = fragment(view.lc_icon_button_to("Delete", "/files/1", icon: "trash", method: :delete, variant: :outline, tone: :destructive, size: :sm)).at_css("button")
      assert_includes delete["class"].split, "text-destructive"
      assert_includes delete["class"].split, "border-[color-mix(in_oklab,var(--destructive)_32%,var(--border))]"
      assert_equal %w[outline destructive], [ delete["data-variant"], delete["data-tone"] ]
      link = fragment(view.lc_icon_button_link_to("Back", "/", icon: "chevron-left", variant: :secondary)).at_css("a")
      assert_includes link["class"].split, "bg-(--lc-button-bg)"
      assert_raises(ArgumentError) { view.lc_icon_button("X", icon: "x-mark", tone: :loud) }
    end

    test "a block replaces the icon with custom content" do
      button = fragment(view.lc_icon_button("Account", size: :sm) { view.tag.span("AL", class: "avatar") }).at_css("button[data-slot=icon-button]")
      assert_equal "Account", button["aria-label"]
      assert_equal "AL", button.at_css("span.avatar").text
      assert_nil button.at_css("svg")
      assert_raises(ArgumentError) { view.lc_icon_button("Empty") }
    end

    test "icon button links keep the label and refuse to be disabled" do
      link = fragment(view.lc_icon_button_link_to("Back", "/groups", icon: "chevron-left", class: "md:hidden")).at_css("a")
      assert_equal "/groups", link["href"]
      assert_equal "Back", link["aria-label"]
      assert_equal "icon-button", link["data-slot"]
      assert_includes link["class"].split, "md:hidden"
      assert link.at_css("svg[aria-hidden=true]")
      assert_raises(ArgumentError) { view.lc_icon_button_link_to("Back", "/", icon: "x-mark", disabled: true) }
    end

    test "icon button forms keep Rails' method and form options" do
      html = fragment(view.lc_icon_button_to("Delete", "/attachments/1", icon: "trash", method: :delete, form: { data: { turbo_confirm: "Sure?" } }))
      form = html.at_css("form")
      assert_equal "/attachments/1", form["action"]
      assert_equal "Sure?", form["data-turbo-confirm"]
      assert_equal "delete", form.at_css("input[name=_method]")["value"]
      assert_equal "Delete", form.at_css("button[type=submit]")["aria-label"]
    end

    test "button forms step out of the layout so the button sits in the caller's row" do
      plain = fragment(view.lc_button_to("Go", "/")).at_css("form")
      assert_equal %w[contents], plain["class"].split

      styled = fragment(view.lc_icon_button_to("Delete", "/files/1", icon: "trash", form: { class: "flex", data: { turbo_stream: true } })).at_css("form")
      assert_equal %w[flex], styled["class"].split
      assert_equal "true", styled["data-turbo-stream"]
    end

    test "the icon follows the button size unless icon_size: picks another tier" do
      icon = ->(html) { fragment(html).at_css("[data-slot=icon-button]")["class"].split.grep(/\A\[&_svg\]:size-/) }
      assert_equal %w[[&_svg]:size-4.5], icon.(view.lc_icon_button("Close", icon: "x-mark", size: :sm))
      assert_equal %w[[&_svg]:size-5], icon.(view.lc_icon_button("Close", icon: "x-mark", size: :sm, icon_size: :md))
      assert_equal %w[[&_svg]:size-6], icon.(view.lc_icon_button_link_to("Back", "/", icon: "chevron-left", icon_size: :lg))
      assert_equal %w[[&_svg]:size-5], icon.(view.lc_icon_button_to("Delete", "/files/1", icon: "trash", size: :lg, icon_size: :md))
      assert_raises(ArgumentError) { view.lc_icon_button("Close", icon: "x-mark", icon_size: :xl) }
    end

    test "the inset variant fills with the page colour for a quiet control on a card" do
      button = fragment(view.lc_icon_button("Next month", icon: "chevron-right", variant: :inset)).at_css("button")
      classes = button["class"].split
      assert_includes classes, "[--lc-button-bg:var(--background)]"
      assert_includes classes, "text-muted-foreground"
      assert_equal "inset", button["data-variant"]
      assert_includes view.lc_button_class(variant: :inset, tone: :destructive).split, "text-destructive"
    end

    test "buttons, links and button forms take block: for full width" do
      html = fragment(view.lc_button("Save", block: true) + view.lc_button_link_to("Open", "/", block: true) + view.lc_button_to("Go", "/", block: true))
      assert html.css("button[data-slot=button], a[data-slot=button]").all? { it["class"].split.include?("w-full") }
      assert_equal 3, html.css("[data-slot=button]").size
    end

    test "public button variants and sizes are strict and accept strings" do
      html = view.lc_button("Remove", variant: "destructive", size: "sm")
      assert_includes fragment(html).at_css("button")["class"].split, "[--lc-button-bg:color-mix(in_oklab,var(--destructive)_60%,black)]"
      assert_includes fragment(view.lc_button("More", variant: "outline")).at_css("button")["class"].split, "border-border"
      assert_includes fragment(view.lc_button("More", variant: "glass")).at_css("button")["class"].split, "lc-glass"

      { variant: :accent, size: :nav }.each do |name, value|
        error = assert_raises(ArgumentError) { view.lc_button("Save", **{ name => value }) }
        assert_includes error.message, name.to_s
      end
    end

    test "a current button link is not pressed" do
      link = fragment(view.lc_button_link_to("Current", "/projects", aria: { current: "page" }))
      assert_equal "page", link.at_css("a")["aria-current"]
      assert_nil link.at_css("a")["aria-pressed"]
    end
  end
end
