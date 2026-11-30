require "test_helper"

module Lostcoords::Ui
  class DialogTest < HelperTest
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
      assert_raises(ArgumentError) { view.lc_dialog(id: "d", title: "D", size: :huge) { "Body" } }
      titled = fragment(view.lc_dialog(id: "merge", title: "Merge", description: "Pick one", trigger: false,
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
      sheet = fragment(view.lc_confirm_sheet).at_css("dialog")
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

    test "dialog instances own distinct labels controls and required wiring" do
      first = view.lc_dialog(id: "one", title: "First", data: { lc_dialog_target: "wrong", action: "custom#submit" }, "data-lc-dialog-target": "flat-wrong", aria: { labelledby: "wrong", describedby: "help" }) { view.tag.p("First body") }
      second = view.lc_dialog(id: "two", title: "Second") { "Second body" }
      dialogs = fragment(first + second)
      assert_equal [ "one", "two" ], dialogs.css("dialog").map { |node| node["id"] }
      assert_equal "one-title", dialogs.at_css("#one")["aria-labelledby"]
      assert_equal "help", dialogs.at_css("#one")["aria-describedby"]
      assert_equal "dialog", dialogs.at_css("#one")["data-lc-dialog-target"]
      assert_equal "one", dialogs.at_css("button[aria-controls=one]")["aria-controls"]
      assert_equal "First body", dialogs.at_css("#one p").text
      assert dialogs.at_css("button[data-action='lc-dialog#close'][aria-label='Close First']")
    end

    test "dialogs reject an unknown kind, a blank id and unknown detents" do
      assert_raises(ArgumentError) { view.lc_dialog_class(kind: :nope) }
      assert_raises(ArgumentError) { view.lc_dialog(id: "", title: "Dialog") { "Body" } }
      assert_raises(ArgumentError) { view.lc_dialog(id: "lc-sheet", title: "Sheet", detents: "short") { "Body" } }
    end
  end
end
