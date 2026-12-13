require "test_helper"

module Lostcoords::Ui
  class DialogTest < HelperTest
    test "a dialog is a framed sheet with a title, a description, a close button and its parts" do
      html = render('<%= lc_dialog id: "d", title: "Create", description: "Name it", label: "New" do |dialog| %><p>Body</p><%= dialog.footer do %><%= dialog.close %><% end %><% end %>')
      dialog = html.at_css("dialog#d[data-slot=dialog]")
      header = dialog.at_css("> [data-slot=dialog-content] > header[data-slot=dialog-header]")

      assert_equal %w[lc-sheet lc-dialog lc-dialog--md], dialog["class"].split
      assert_equal %w[d-title d-description lc-sheet fit], [ dialog["aria-labelledby"], dialog["aria-describedby"], dialog["data-controller"], dialog["data-lc-sheet-detents"] ]
      assert_equal %w[Create dialog-title], header.at_css("h2#d-title").then { |title| [ title.text, title["data-slot"] ] }
      assert_equal "Name it", header.at_css("p#d-description[data-slot=dialog-description]").text
      assert_equal [ "Close Create", "", "dialog-dismiss" ], header.at_css("> button").then { |close| [ close["aria-label"], close["data-lc-dialog-close"], close["data-slot"] ] }
      assert_equal "Body", dialog.at_css("[data-slot=dialog-body] > p").text
      close = dialog.at_css("[data-slot=dialog-body] [data-slot=dialog-footer] [data-slot=dialog-close]")
      assert_equal [ "", "Cancel", nil ], [ close["data-lc-dialog-close"], close.text, close["data-action"] ]
    end

    test "the trigger is a button named by label: beside the dialog, which data-lc-dialog-open names" do
      html = fragment(view.lc_dialog(id: "edit", title: "Edit project", label: "Edit", trigger_variant: :ghost, trigger_size: :sm, icon: "pencil",
        trigger_attributes: { class: "w-full", data: { lc_dialog_open: "other" } }) { "Body" })
      trigger = html.at_css("button[data-slot=dialog-trigger]")

      assert_equal %w[button dialog], html.element_children.map(&:name), "no host around them"
      assert_equal %w[lc-button lc-button--ghost lc-button--sm w-full], trigger["class"].split
      assert_equal [ "Edit", "dialog", "edit", "edit", nil ], [ trigger.text.strip, trigger["aria-haspopup"], trigger["aria-controls"], trigger["data-lc-dialog-open"], trigger["data-action"] ]
      assert trigger.at_css("svg"), "icon: leads the button"
      assert_nil html.at_css("[data-controller~=lc-dialog], [data-lc-dialog-target]")

      icon = fragment(view.lc_dialog(id: "edit", title: "Edit project", label: "Edit", trigger: :icon, icon: "pencil") { "Body" }).at_css("[data-slot=dialog-trigger]")
      assert_equal "Edit", icon["aria-label"]
      assert_includes icon["class"].split, "lc-icon-button"
      assert_raises(ArgumentError) { view.lc_dialog(id: "edit", title: "Edit project") { "Body" } }
      assert_raises(ArgumentError) { view.lc_dialog(id: "edit", title: "Edit project", label: "Edit", trigger: :icon) { "Body" } }
      assert_raises(ArgumentError) { view.lc_dialog(id: "edit", title: "Edit project", label: "Edit", trigger: :link) { "Body" } }
      assert_match(/trigger_variant|variant/, assert_raises(ArgumentError) { view.lc_dialog(id: "edit", title: "Edit", label: "Edit", trigger_variant: :loud) { "Body" } }.message)
      assert_match(/wrapper_attributes: was removed in 0.24.0; the trigger and the dialog render side by side/,
        assert_raises(ArgumentError) { view.lc_dialog(id: "edit", title: "Edit", label: "Edit", wrapper_attributes: { class: "x" }) { "" } }.message)
    end

    test "trigger: takes what a menu's does: rendered HTML is the icon button's content, named by label:" do
      trigger = fragment(view.lc_dialog(id: "who", title: "Who", label: "Who paid", trigger: view.tag.span("AK")) { "" }).at_css("[data-slot=dialog-trigger]")
      assert_equal [ "AK", "Who paid", "who" ], [ trigger.text, trigger["aria-label"], trigger["data-lc-dialog-open"] ]
      assert_includes trigger["class"].split, "lc-icon-button"
    end

    test "a dialog's icon trigger takes trigger_variant: and is quiet only without one" do
      trigger = ->(**options) { fragment(view.lc_dialog(id: "edit", title: "Edit", label: "Edit", icon: "pencil", **options) { "" }).at_css("[data-slot=dialog-trigger]")["class"].split }
      assert_equal %w[lc-icon-button lc-icon-button--ghost lc-icon-button--md lc-icon-button--quiet], trigger.(trigger: :icon)
      assert_equal %w[lc-icon-button lc-icon-button--secondary lc-icon-button--md], trigger.(trigger: :icon, trigger_variant: :secondary)
      assert_equal %w[lc-button lc-button--secondary lc-button--md], trigger.()
    end

    test "a dialog without a trigger is the dialog alone, its close buttons marked data-lc-dialog-close" do
      html = render(<<~ERB)
        <%= lc_dialog id: "import", title: "Import", trigger: false, size: :lg, close_label: "Discard import",
              data: { import_target: "dialog" }, aria: { live: "polite" } do |dialog| %>
          <%= dialog.footer do %><%= dialog.close %><% end %>
        <% end %>
      ERB
      dialog = html.at_css("dialog")

      assert_equal %w[dialog], html.element_children.map(&:name)
      assert_equal [ "dialog", "polite" ], [ dialog["data-import-target"], dialog["aria-live"] ]
      assert_includes dialog["class"].split, "lc-dialog--lg"
      assert_equal [ "", "Discard import" ], dialog.at_css("[data-slot=dialog-dismiss]").then { |dismiss| [ dismiss["data-lc-dialog-close"], dismiss["aria-label"] ] }
      assert_equal "", dialog.at_css("[data-slot=dialog-close]")["data-lc-dialog-close"]
      assert_raises(ArgumentError) { view.lc_dialog(id: "d", title: "D", trigger: false, trigger_attributes: { class: "x" }) { "Body" } }
      assert_match(/close_action: was removed in 0.24.0; its close buttons carry data-lc-dialog-close/,
        assert_raises(ArgumentError) { view.lc_dialog(id: "d", title: "D", trigger: false, close_action: "import#close") { "" } }.message)
    end

    test "the confirm dialog is an alert dialog with a message slot and both accept tones" do
      dialog = fragment(view.lc_confirm_dialog(class: "print:hidden")).at_css("dialog#lc-confirm")
      accepts = dialog.css("button[data-slot=confirm-dialog-accept]")
      dismiss = dialog.at_css("button[data-slot=confirm-dialog-dismiss]")

      assert_equal %w[lc-sheet lc-dialog lc-dialog--context print:hidden], dialog["class"].split
      assert_equal %w[alertdialog lc-confirm-message lc-confirm-description true -1], [ dialog["role"], dialog["aria-labelledby"], dialog["aria-describedby"], dialog["data-turbo-permanent"], dialog["tabindex"] ]
      assert_equal "true", dialog["hx-preserve"]
      assert_nil dialog["data-controller"], "the first confirm attaches lc-sheet, so a page that asks nothing loads none of its code"
      assert_equal "fit", dialog["data-lc-sheet-detents"]
      assert dialog.at_css("#lc-confirm-message[data-slot=confirm-dialog-message]")
      assert dialog.at_css("#lc-confirm-description[data-slot=confirm-dialog-description][hidden]")
      assert_equal "dialog", dialog.at_css("form[data-slot=confirm-dialog-content]")["method"]
      assert_equal "Cancel", dialog.at_css("[data-slot=confirm-dialog-cancel][value=cancel][type=submit]").text
      assert_equal %w[submit cancel Close], %w[type value aria-label].map { |name| dismiss[name] }
      assert_equal [ false, true ], accepts.map { |button| button.key?("hidden") }
      assert_equal [ false, true ], accepts.map { |button| button["class"].split.include?("lc-button--destructive") }
      assert_equal %w[confirm confirm], accepts.map { |button| button["value"] }
    end

    test "the confirm dialog holds a hidden phrase field for type-to-confirm" do
      dialog = fragment(view.lc_confirm_dialog).at_css("dialog#lc-confirm")
      phrase = dialog.at_css("[data-slot=confirm-dialog-phrase][hidden]")

      assert_equal "Type {phrase} to confirm", phrase.at_css("label[data-slot=confirm-dialog-phrase-label]").text
      input = phrase.at_css("input")
      assert_equal [ "lc-confirm-phrase", "off" ], [ input["id"], input["autocomplete"] ]
      assert_equal "lc-confirm-phrase", phrase.at_css("label")["for"]
    end

    test "dialog instances own distinct labels, controls and required wiring" do
      first = view.lc_dialog(id: "one", title: "First", label: "Open first", data: { action: "custom#submit" }, aria: { labelledby: "wrong", describedby: "help" }) { view.tag.p("First body") }
      second = view.lc_dialog(id: "two", title: "Second", label: "Open second") { "Second body" }
      dialogs = fragment(first + second)

      assert_equal %w[one two], dialogs.css("dialog").map { |node| node["id"] }
      assert_equal %w[one-title help custom#submit], dialogs.at_css("#one").then { |one| [ one["aria-labelledby"], one["aria-describedby"], one["data-action"] ] }
      assert_equal "Open first", dialogs.at_css("button[aria-controls=one]").text
      assert_equal "First body", dialogs.at_css("#one p").text
      assert dialogs.at_css("#one button[data-lc-dialog-close][aria-label='Close First']")
      assert_equal %w[one two], dialogs.css("button[data-slot=dialog-trigger]").map { it["data-lc-dialog-open"] }
    end

    test "lc_modal_frame is the layout's frame for dialogs, marked for the kit and named modal unless id: says" do
      frame = fragment(view.lc_modal_frame(class: "contents")).at_css("turbo-frame")
      assert_equal [ "modal", "", "contents" ], [ frame["id"], frame["data-lc-modal-frame"], frame["class"] ]
      assert_equal "Dialog", fragment(view.lc_modal_frame(id: "sheet") { "Dialog" }).at_css("turbo-frame#sheet[data-lc-modal-frame]").text
      assert_raises(ArgumentError) { view.lc_modal_frame(id: "") }
    end
  end
end
