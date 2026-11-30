require "test_helper"

module Lostcoords::Ui
  class PartsTest < ActiveSupport::TestCase
    setup do
      @view = ApplicationController.new.view_context
    end

    def fragment(html) = Nokogiri::HTML.fragment(html)
    def render(erb) = fragment(@view.render(inline: erb))

    test "cards yield header, content and footer parts with slots" do
      html = render(<<~ERB)
        <%= lc_card do |card| %>
          <%= card.header title: "Members", description: "People here" do %><%= lc_button "Invite" %><% end %>
          <%= card.content do %>Body<% end %>
          <%= card.footer do %>Save<% end %>
        <% end %>
      ERB
      card = html.at_css("[data-slot=card]")
      assert_includes card["class"].split, "gap-inset"
      assert_equal "Members", card.at_css("h3[data-slot=card-title]").text
      assert_equal "People here", card.at_css("[data-slot=card-description]").text
      assert card.at_css("[data-slot=card-action] button[data-slot=button]")
      assert_equal %w[card-header card-content card-footer], card.element_children.map { it["data-slot"] }
    end

    test "alerts take a title and an actions part" do
      html = render('<%= lc_alert "Declined.", title: "Payment failed", tone: :warning do |alert| %><%= alert.actions do %>Retry<% end %><% end %>')
      alert = html.at_css("[data-slot=alert]")
      assert_equal "status", alert["role"]
      assert_equal "Payment failed", alert.at_css("[data-slot=alert-title]").text
      assert_equal "Declined.", alert.at_css("[data-slot=alert-description]").text
      assert_equal "Retry", alert.at_css("[data-slot=alert-actions]").text
      assert_raises(ArgumentError) { @view.lc_alert(nil) }
    end

    test "dialogs describe themselves and yield footer and close parts" do
      html = render('<%= lc_dialog id: "d", title: "Create", description: "Name it" do |dialog| %><%= dialog.footer do %><%= dialog.close %><% end %><% end %>')
      dialog = html.at_css("dialog")
      assert_equal "d-description", dialog["aria-describedby"]
      assert_equal "Name it", dialog.at_css("#d-description").text
      close = dialog.at_css("[data-slot=dialog-footer] [data-slot=dialog-close]")
      assert_equal "lc-dialog#close", close["data-action"]
      assert_equal "Cancel", close.text
      assert_equal "Close Create", dialog.at_css("header button")["aria-label"]
    end

    test "a dialog without a trigger is opened and closed by the caller's controller" do
      html = render(<<~ERB)
        <%= lc_dialog id: "import", title: "Import", trigger: false, size: :lg, close_action: "import#close", close_label: "Discard import",
              data: { import_target: "dialog" }, aria: { live: "polite" } do |dialog| %>
          <%= dialog.actions do %><a href="/help">Help</a><% end %>
          <%= dialog.footer do %><%= dialog.close %><% end %>
        <% end %>
      ERB
      dialog = html.at_css("dialog")
      assert_nil html.at_css("[data-controller~=lc-dialog]")
      assert_nil html.at_css("[data-slot=dialog-trigger]")
      assert_equal "dialog", dialog["data-import-target"]
      assert_nil dialog["data-lc-dialog-target"]
      assert_equal "polite", dialog["aria-live"]
      assert_includes dialog["class"].split, "lc-dialog-lg"
      dismiss = dialog.at_css("[data-slot=dialog-dismiss]")
      assert_equal "import#close", dismiss["data-action"]
      assert_equal "Discard import", dismiss["aria-label"]
      assert_equal "import#close", dialog.at_css("[data-slot=dialog-close]")["data-action"]
      assert_equal [ "a", "button" ], dialog.css("[data-slot=dialog-actions] a, [data-slot=dialog-actions] button").map(&:name)
      assert_nil dialog.at_css("[data-slot=dialog-body] a[href='/help']")
      assert_raises(ArgumentError) { @view.lc_dialog(id: "d", title: "D", size: :huge) { "Body" } }
      titled = fragment(@view.lc_dialog(id: "merge", title: "Merge", description: "Pick one", trigger: false,
        title_attributes: { id: "wrong", data: { merge_target: "title" } }, description_attributes: { data: { merge_target: "body" } }) { "Body" })
      assert_equal "merge-title", titled.at_css("[data-merge-target=title]")["id"]
      assert_equal "dialog-title", titled.at_css("h2")["data-slot"]
      assert_equal "merge-description", titled.at_css("[data-merge-target=body]")["id"]
    end

    test "a dialog's custom trigger carries the wiring and replaces the default button" do
      html = render('<%= lc_dialog id: "ledger", title: "Ledger" do |dialog| %><% dialog.trigger(class: "p-0") { |attrs| tag.button("€12", type: "button", **attrs) } %>Body<% end %>')
      wrapper = html.at_css("[data-controller=lc-dialog]")
      trigger = wrapper.at_css("> button")
      assert_equal [ "€12", "dialog", "ledger", "lc-dialog#open", "p-0" ], [ trigger.text, trigger["aria-haspopup"], trigger["aria-controls"], trigger["data-action"], trigger["class"] ]
      assert_nil html.at_css("[data-slot=dialog-trigger]")
      assert_equal "dialog", html.at_css("dialog#ledger")["data-lc-dialog-target"]
      assert_raises(ActionView::Template::Error, ArgumentError) do
        render('<%= lc_dialog id: "x", title: "X", trigger: false do |dialog| %><% dialog.trigger { |attrs| tag.button("X", **attrs) } %><% end %>')
      end
    end

    test "the confirm sheet renders once with a message slot and both accept tones" do
      sheet = fragment(@view.lc_confirm_sheet).at_css("dialog")
      assert_equal "lc-confirm-sheet", sheet["id"]
      assert_equal "lc-confirm-sheet-message", sheet["aria-labelledby"]
      assert sheet.at_css("#lc-confirm-sheet-message[data-slot=confirm-sheet-message]")
      assert_equal "lc-confirm-sheet-description", sheet["aria-describedby"]
      assert sheet.at_css("#lc-confirm-sheet-description[data-slot=confirm-sheet-description][hidden]")
      assert_equal "true", sheet["data-turbo-permanent"]
      assert_includes sheet["data-controller"].split, "lc-sheet"
      assert_equal "dialog", sheet.at_css("form")["method"]
      assert_equal "Cancel", sheet.at_css("[data-slot=confirm-sheet-cancel][value=cancel]").text
      dismiss = sheet.at_css("button[data-slot=confirm-sheet-dismiss]")
      assert_equal [ "submit", "cancel", "Close" ], %w[type value aria-label].map { |name| dismiss[name] }
      accepts = sheet.css("[data-slot=confirm-sheet-accept]")
      assert_equal [ "primary", "destructive" ], accepts.map { |button| button["data-variant"] }
      assert_equal [ false, true ], accepts.map { |button| button.key?("hidden") }
      assert_equal [ "confirm", "confirm" ], accepts.map { |button| button["value"] }
    end

    test "fields yield an object that splats into controls and accept several errors" do
      html = render('<%= lc_field label: "Name", id: "n", error: ["Too short", "Taken"] do |field| %><%= lc_input **field %><% end %>')
      input = html.at_css("input")
      assert_equal "n", input["id"]
      assert_equal "true", input["aria-invalid"]
      assert_equal "n-error", input["aria-describedby"]
      assert_equal %w[Too\ short Taken], html.at_css("[data-slot=field-error]").children.select(&:text?).map(&:text)
      assert_equal "true", html.at_css("[data-slot=field]")["data-invalid"]
    end

    test "buttons expose slot, variant and size" do
      button = fragment(@view.lc_button("Save", variant: :secondary, size: :sm)).at_css("button")
      assert_equal %w[button secondary sm], %w[data-slot data-variant data-size].map { button[it] }
    end

    test "checkboxes, radios and switches" do
      html = fragment(@view.lc_switch("Public", name: "public", checked: true, hint: "Visible"))
      assert_equal "0", html.at_css("input[type=hidden][name=public]")["value"]
      switch = html.at_css("input[role=switch]")
      assert switch["checked"]
      assert_includes switch["class"].split, "lc-switch"
      assert_includes html.at_css("label").text, "Visible"

      checkbox = fragment(@view.lc_checkbox("Email me", name: "notify", unchecked_value: nil))
      assert_nil checkbox.at_css("input[type=hidden]")
      assert_equal "Email me", checkbox.at_css("label").text

      bare = fragment(@view.lc_checkbox(nil, name: "rows[]", value: "a", unchecked_value: nil, form: "bulk", aria: { label: "Select lunch" }))
      assert_nil bare.at_css("label")
      assert_equal [ "bulk", "Select lunch" ], %w[form aria-label].map { |name| bare.at_css("input.lc-checkbox")[name] }
      assert_raises(ArgumentError) { @view.lc_checkbox(nil, name: "rows[]") }

      radio = fragment(@view.lc_choice_group(legend: "Plan", error: "Pick one") { @view.lc_radio("Free", name: "plan", value: "free") })
      assert_equal "Plan", radio.at_css("fieldset legend").text
      assert_equal "true", radio.at_css("fieldset")["aria-invalid"]
      assert radio.at_css("input[type=radio][name=plan][value=free]")
    end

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
      assert_raises(ArgumentError) { @view.lc_tabs(id: "t", label: "P") { } }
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
      assert_raises(ArgumentError) { @view.lc_tabs(id: "t", label: "P", orientation: :diagonal) { } }
      assert_raises(ArgumentError) { @view.lc_tabs(id: "t", label: "P", activation: :eager) { } }
    end

    test "tooltips describe their trigger" do
      html = render('<%= lc_tooltip "Copy link", id: "tip", side: :bottom do |tip| %><%= lc_button "Copy", **tip %><% end %>')
      assert_equal "tip", html.at_css("button")["aria-describedby"]
      assert_equal "Copy link", html.at_css("#tip[role=tooltip]").text
      assert_equal "bottom", html.at_css("[data-slot=tooltip]")["data-side"]
      assert_raises(ArgumentError) { @view.lc_tooltip("x", id: "t", side: :left) }
    end

    test "a tooltip without an id repeats its trigger's label and is not read" do
      html = render('<%= lc_tooltip "Copy" do |tip| %><%= lc_button "Copy", **tip %><% end %>')
      assert_nil html.at_css("button")["aria-describedby"]
      content = html.at_css("[data-slot=tooltip-content]")
      assert_equal "true", content["aria-hidden"]
      assert_nil content["role"]
      assert_nil content["id"]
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

    test "breadcrumbs link ancestors and mark the current page" do
      html = fragment(@view.lc_breadcrumb([ [ "Projects", "/p" ], "Website" ]))
      assert_equal "Breadcrumb", html.at_css("nav")["aria-label"]
      assert_equal "/p", html.at_css("li:first-child a")["href"]
      assert_equal "page", html.at_css("li:last-child span")["aria-current"]
      assert_equal 1, html.css("svg").size
      assert_raises(ArgumentError) { @view.lc_breadcrumb([]) }
    end

    test "description lists pair terms and details" do
      html = render('<%= lc_description_list do |list| %><%= list.item "Owner", "Ada" %><%= list.item("Plan") { "Pro" } %><% end %>')
      assert_equal %w[Owner Plan], html.css("dt").map(&:text)
      assert_equal %w[Ada Pro], html.css("dd").map(&:text)
    end
    test "nav lists group links and mark the current page" do
      html = render('<%= lc_nav_list label: "Docs" do |nav| %><%= nav.group "Guides" do %><%= nav.link "Install", "/install", current: true %><%= nav.link "Theme", "/theme" %><% end %><% end %>')
      assert_equal "Docs", html.at_css("nav")["aria-label"]
      assert_equal "Guides", html.at_css("[data-slot=nav-group] ul")["aria-label"]
      assert_equal "page", html.at_css("a[href='/install']")["aria-current"]
      assert_nil html.at_css("a[href='/theme']")["aria-current"]
      assert_empty html.css("[id]"), "groups render no ids, so the navigation can appear twice"

      compact = render('<%= lc_nav_list label: "On this page", compact: true do |nav| %><%= nav.link "Usage", "#usage", indent: true %><% end %>')
      assert_equal "true", compact.at_css("nav")["data-compact"]
      assert_includes compact.at_css("li")["class"], "ps-content"
    end

    test "pagers link previous and next pages" do
      html = fragment(@view.lc_pager(previous: [ "Button", "/button" ], next: [ "Card", "/card" ]))
      assert_equal "prev", html.at_css("a[href='/button']")["rel"]
      assert_includes html.at_css("a[rel=next]").text, "Card"
      compact = fragment(@view.lc_pager(next: [ "Card", "/card" ], compact: true))
      assert_equal "Next: Card", compact.at_css("a")["aria-label"]
      assert_equal 1, compact.css("a").size
      assert_raises(ArgumentError) { @view.lc_pager }
    end

    test "links, skip links and radio cards" do
      link = fragment(@view.lc_link("Guide", "/guide", tone: :muted)).at_css("a")
      assert_includes link["class"].split, "text-muted-foreground"
      assert_raises(ArgumentError) { @view.lc_link("Guide", nil) }
      assert_raises(ArgumentError) { @view.lc_link("Guide", "/", tone: :loud) }

      skip = fragment(@view.lc_skip_link).at_css("a")
      assert_equal [ "#main", "Skip to content" ], [ skip["href"], skip.text ]
      assert_includes skip["class"].split, "sr-only"

      card = fragment(@view.lc_radio("Team", name: "plan", value: "team", card: true) { "Preview" })
      label = card.at_css("label")
      assert_equal "true", label["data-card"]
      assert_includes label["class"].split, "has-checked:border-primary"
      assert_includes label.text, "Preview"
    end

    test "tooltips open from hover and focus" do
      html = render('<%= lc_tooltip "Copy", id: "tip" do |tip| %><%= lc_button "Copy", **tip %><% end %>')
      tooltip = html.at_css("[data-slot=tooltip]")
      assert_equal "lc-tooltip", tooltip["data-controller"]
      refute_includes tooltip["data-action"], "keydown", "Escape goes through the dismiss stack"
      assert_includes tooltip["data-action"], "mouseenter->lc-tooltip#show"
      assert_equal "content", html.at_css("#tip")["data-lc-tooltip-target"]
    end

    test "toast regions hold toasts and open in the top layer" do
      html = render('<%= lc_toast_region id: "toasts" do %><%= lc_toast "Saved", timeout: 0 %><% end %>')
      region = html.at_css("#toasts.lc-toast-region")
      assert_equal "lc-toast-region", region["data-controller"]
      assert_equal "toast-region", region["data-slot"]
      assert_equal "Saved", region.at_css("[data-slot=toast]").text
      assert_equal %w[status polite], [ region["role"], region["aria-live"] ]
      assert_nil region.at_css("[data-slot=toast]")["role"], "the region announces its toasts"
      assert_equal "alert", render('<%= lc_toast "Failed", tone: :destructive %>').at_css("[data-slot=toast]")["role"]
    end
  end
end
