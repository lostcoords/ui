require "test_helper"

module Lostcoords::Ui
  class DialogTest < HelperTest
    test "a dialog is a framed sheet with a title, a description, a close button and its parts" do
      html = render('<%= lc_dialog id: "d", title: "Create", description: "Name it", label: "New" do |dialog| %><p>Body</p><%= dialog.footer do %><%= dialog.close %><% end %><% end %>')
      dialog = html.at_css("dialog#d[data-slot=dialog]")
      header = dialog.at_css("> [data-slot=dialog-content] > header[data-slot=dialog-header]")

      assert_equal %w[lc-sheet lc-dialog lc-dialog--md], dialog["class"].split
      assert_equal %w[d-title d-description lc-sheet fit], [ dialog["aria-labelledby"], dialog["aria-describedby"], dialog["data-controller"], dialog["data-lc-sheet-detents-value"] ]
      assert_equal %w[Create dialog-title], header.at_css("h2#d-title").then { |title| [ title.text, title["data-slot"] ] }
      assert_equal "Name it", header.at_css("p#d-description[data-slot=dialog-description]").text
      assert_equal [ "Close Create", "lc-dialog#close", "dialog-dismiss" ], header.at_css("> button").then { |close| [ close["aria-label"], close["data-action"], close["data-slot"] ] }
      assert_equal "Body", dialog.at_css("[data-slot=dialog-body] > p").text
      close = dialog.at_css("[data-slot=dialog-body] [data-slot=dialog-footer] [data-slot=dialog-close]")
      assert_equal %w[lc-dialog#close Cancel], [ close["data-action"], close.text ]
    end

    test "the trigger is a button named by label:, in a host that takes no box" do
      html = fragment(view.lc_dialog(id: "edit", title: "Edit project", label: "Edit", trigger_variant: :ghost, trigger_size: :sm, icon: "pencil",
        trigger_attributes: { class: "w-full" }, wrapper_attributes: { class: "sm:contents" }) { "Body" })
      host = html.at_css("div[data-controller=lc-dialog]")
      trigger = host.at_css("> button[data-slot=dialog-trigger]")

      assert_equal %w[lc-dialog-host sm:contents], host["class"].split
      assert_equal %w[lc-button lc-button--ghost lc-button--sm w-full], trigger["class"].split
      assert_equal %w[Edit dialog edit lc-dialog#open], [ trigger.text.strip, trigger["aria-haspopup"], trigger["aria-controls"], trigger["data-action"] ]
      assert trigger.at_css("svg"), "icon: leads the button"
      assert_equal "dialog", host.at_css("> dialog#edit")["data-lc-dialog-target"]

      icon = fragment(view.lc_dialog(id: "edit", title: "Edit project", label: "Edit", trigger: :icon, icon: "pencil") { "Body" }).at_css("[data-slot=dialog-trigger]")
      assert_equal "Edit", icon["aria-label"]
      assert_includes icon["class"].split, "lc-icon-button"
      assert_raises(ArgumentError) { view.lc_dialog(id: "edit", title: "Edit project") { "Body" } }
      assert_raises(ArgumentError) { view.lc_dialog(id: "edit", title: "Edit project", label: "Edit", trigger: :icon) { "Body" } }
      assert_raises(ArgumentError) { view.lc_dialog(id: "edit", title: "Edit project", label: "Edit", trigger: :link) { "Body" } }
      assert_match(/trigger_variant|variant/, assert_raises(ArgumentError) { view.lc_dialog(id: "edit", title: "Edit", label: "Edit", trigger_variant: :loud) { "Body" } }.message)
    end

    test "a dialog's icon trigger takes trigger_variant: and is quiet only without one" do
      trigger = ->(**options) { fragment(view.lc_dialog(id: "edit", title: "Edit", label: "Edit", icon: "pencil", **options) { "" }).at_css("[data-slot=dialog-trigger]")["class"].split }
      assert_equal %w[lc-icon-button lc-icon-button--ghost lc-icon-button--md lc-icon-button--quiet], trigger.(trigger: :icon)
      assert_equal %w[lc-icon-button lc-icon-button--secondary lc-icon-button--md], trigger.(trigger: :icon, trigger_variant: :secondary)
      assert_equal %w[lc-button lc-button--secondary lc-button--md], trigger.()
    end

    test "a dialog without a trigger is opened and closed by the caller's controller" do
      html = render(<<~ERB)
        <%= lc_dialog id: "import", title: "Import", trigger: false, size: :lg, close_action: "import#close", close_label: "Discard import",
              data: { import_target: "dialog" }, aria: { live: "polite" } do |dialog| %>
          <%= dialog.footer do %><%= dialog.close %><% end %>
        <% end %>
      ERB
      dialog = html.at_css("dialog")

      assert_nil html.at_css("[data-controller~=lc-dialog], [data-slot=dialog-trigger]")
      assert_equal [ "dialog", nil, "polite" ], [ dialog["data-import-target"], dialog["data-lc-dialog-target"], dialog["aria-live"] ]
      assert_includes dialog["class"].split, "lc-dialog--lg"
      assert_equal [ "import#close", "Discard import" ], dialog.at_css("[data-slot=dialog-dismiss]").then { |dismiss| [ dismiss["data-action"], dismiss["aria-label"] ] }
      assert_equal "import#close", dialog.at_css("[data-slot=dialog-close]")["data-action"]
      assert_equal "dialog", fragment(view.lc_dialog(id: "m", title: "Members", trigger: false, data: { lc_dialog_target: "dialog" }) { "" }).at_css("dialog")["data-lc-dialog-target"]
      assert_raises(ArgumentError) { view.lc_dialog(id: "d", title: "D", trigger: false, wrapper_attributes: { class: "x" }) { "Body" } }
    end

    test "a dialog's custom trigger carries the wiring and replaces the default button" do
      html = render('<%= lc_dialog id: "ledger", title: "Ledger" do |dialog| %><% dialog.trigger(class: "p-0") { |attrs| tag.button("€12", type: "button", **attrs) } %>Body<% end %>')
      trigger = html.at_css("[data-controller=lc-dialog] > button")

      assert_equal [ "€12", "dialog", "ledger", "lc-dialog#open", "p-0" ], [ trigger.text, trigger["aria-haspopup"], trigger["aria-controls"], trigger["data-action"], trigger["class"] ]
      assert_nil html.at_css("[data-slot=dialog-trigger]")
      assert_equal "dialog", html.at_css("dialog#ledger")["data-lc-dialog-target"]
      assert_raises(ActionView::Template::Error, ArgumentError) do
        render('<%= lc_dialog id: "x", title: "X", trigger: false do |dialog| %><% dialog.trigger { |attrs| tag.button("X", **attrs) } %><% end %>')
      end
    end

    test "a context dialog is compact and opens beside its trigger" do
      dialog = fragment(view.lc_dialog(id: "c", title: "Quick", label: "Open", kind: :context) { "" }).at_css("dialog")
      assert_equal %w[lc-sheet lc-dialog lc-dialog--context], dialog["class"].split
      assert dialog.key?("data-lc-dialog-context")

      wide = fragment(view.lc_dialog(id: "c", title: "Quick", label: "Open", kind: :context, size: :md) { "" }).at_css("dialog")
      assert_equal %w[lc-sheet lc-dialog lc-dialog--md lc-dialog--context], wide["class"].split
      refute fragment(view.lc_dialog(id: "m", title: "Modal", label: "Open") { "" }).at_css("dialog").key?("data-lc-dialog-context")
    end

    test "an anchored dialog keeps its size and opens beside the control that opened it" do
      dialog = fragment(view.lc_dialog(id: "a", title: "Feedback", label: "Open", anchored: true, size: :sm) { "" }).at_css("dialog")
      assert_equal %w[lc-sheet lc-dialog lc-dialog--sm lc-dialog--anchored], dialog["class"].split
      assert dialog.key?("data-lc-dialog-context")
      assert_raises(ArgumentError) { view.lc_dialog(id: "a", title: "x", label: "x", anchored: true, kind: :context) { "" } }
      assert_raises(ArgumentError) { view.lc_dialog(id: "a", title: "x", label: "x", anchored: "yes") { "" } }
    end

    test "the confirm dialog is an alert dialog with a message slot and both accept tones" do
      dialog = fragment(view.lc_confirm_dialog(class: "print:hidden")).at_css("dialog#lc-confirm")
      accepts = dialog.css("button[data-slot=confirm-dialog-accept]")
      dismiss = dialog.at_css("button[data-slot=confirm-dialog-dismiss]")

      assert_equal %w[lc-sheet lc-dialog lc-dialog--context print:hidden], dialog["class"].split
      assert_equal %w[alertdialog lc-confirm-message lc-confirm-description true -1], [ dialog["role"], dialog["aria-labelledby"], dialog["aria-describedby"], dialog["data-turbo-permanent"], dialog["tabindex"] ]
      assert_nil dialog["data-controller"], "the first confirm attaches lc-sheet, so a page that asks nothing loads none of its code"
      assert_equal "fit", dialog["data-lc-sheet-detents-value"]
      assert dialog.at_css("#lc-confirm-message[data-slot=confirm-dialog-message]")
      assert dialog.at_css("#lc-confirm-description[data-slot=confirm-dialog-description][hidden]")
      assert_equal "dialog", dialog.at_css("form[data-slot=confirm-dialog-content]")["method"]
      assert_equal "Cancel", dialog.at_css("[data-slot=confirm-dialog-cancel][value=cancel][type=submit]").text
      assert_equal %w[submit cancel Close], %w[type value aria-label].map { |name| dismiss[name] }
      assert_equal [ false, true ], accepts.map { |button| button.key?("hidden") }
      assert_equal [ false, true ], accepts.map { |button| button["class"].split.include?("lc-button--destructive") }
      assert_equal %w[confirm confirm], accepts.map { |button| button["value"] }
    end

    test "dialog instances own distinct labels, controls and required wiring" do
      first = view.lc_dialog(id: "one", title: "First", label: "Open first", data: { lc_dialog_target: "wrong", action: "custom#submit" }, aria: { labelledby: "wrong", describedby: "help" }) { view.tag.p("First body") }
      second = view.lc_dialog(id: "two", title: "Second", label: "Open second") { "Second body" }
      dialogs = fragment(first + second)

      assert_equal %w[one two], dialogs.css("dialog").map { |node| node["id"] }
      assert_equal %w[one-title help dialog custom#submit], dialogs.at_css("#one").then { |one| [ one["aria-labelledby"], one["aria-describedby"], one["data-lc-dialog-target"], one["data-action"] ] }
      assert_equal "Open first", dialogs.at_css("button[aria-controls=one]").text
      assert_equal "First body", dialogs.at_css("#one p").text
      assert dialogs.at_css("button[data-action='lc-dialog#close'][aria-label='Close First']")
    end

    test "dialogs reject an unknown kind, size and detents, and a blank id" do
      assert_raises(ArgumentError) { view.lc_dialog(id: "d", title: "Dialog", label: "Open", kind: :nope) { "Body" } }
      assert_raises(ArgumentError) { view.lc_dialog(id: "d", title: "Dialog", label: "Open", size: :huge) { "Body" } }
      assert_raises(ArgumentError) { view.lc_dialog(id: "", title: "Dialog", label: "Open") { "Body" } }
      assert_raises(ArgumentError) { view.lc_dialog(id: "d", title: "Sheet", label: "Open", detents: "short") { "Body" } }
      assert_match(/lc_dialog has no title_attributes: option/, assert_raises(ArgumentError) { view.lc_dialog(id: "d", title: "D", label: "Open", title_attributes: { id: "x" }) { "" } }.message)
    end

    test "side: makes a dialog a drawer, sm wide unless size: says, with no detents and no context kind" do
      drawer = fragment(view.lc_dialog(id: "nav", title: "Menu", label: "Menu", side: :start) { "Links" }).at_css("dialog#nav")
      assert_equal %w[lc-sheet lc-sheet--start lc-dialog lc-dialog--sm], drawer["class"].split
      assert_equal %w[lc-sheet lc-sheet--end lc-dialog lc-dialog--lg], fragment(view.lc_dialog(id: "f", title: "Filters", label: "Filters", side: :end, size: :lg)).at_css("dialog")["class"].split
      assert_raises(ArgumentError) { view.lc_dialog(id: "x", title: "X", label: "X", side: :top) }
      assert_match(/a side drawer is a modal dialog/, assert_raises(ArgumentError) { view.lc_dialog(id: "x", title: "X", label: "X", side: :start, kind: :context) }.message)
      assert_match(/a side drawer has no detents/, assert_raises(ArgumentError) { view.lc_dialog(id: "x", title: "X", label: "X", side: :start, detents: :large) }.message)
    end

    test "page_url: and keep_in_frame: ride on a dialog that arrives open" do
      dialog = fragment(view.lc_dialog(id: "edit", title: "Edit", trigger: false, open: true, page_url: "/groups/1", keep_in_frame: true) { "Form" }).at_css("dialog#edit")
      assert_equal [ "true", "/groups/1", "true" ], %w[data-lc-sheet-open-value data-lc-sheet-page-url-value data-lc-sheet-keep-in-frame-value].map { dialog[it] }
      assert_match(/are for a sheet that arrives open:/, assert_raises(ArgumentError) { view.lc_dialog(id: "x", title: "X", label: "X", page_url: "/") }.message)
    end

    test "lc_modal_frame is the layout's frame for dialogs, marked for the kit and named modal unless id: says" do
      frame = fragment(view.lc_modal_frame(class: "contents")).at_css("turbo-frame")
      assert_equal [ "modal", "", "contents" ], [ frame["id"], frame["data-lc-modal-frame"], frame["class"] ]
      assert_equal "Dialog", fragment(view.lc_modal_frame(id: "sheet") { "Dialog" }).at_css("turbo-frame#sheet[data-lc-modal-frame]").text
      assert_raises(ArgumentError) { view.lc_modal_frame(id: "") }
    end
  end
end
