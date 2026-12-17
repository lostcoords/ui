# The code on the Turbo and JavaScript guides: the layout's tags, a controller that keeps its state
# through a morph, frames that load, scroll and poll, Stimulus beside the kit, and a Content
# Security Policy with a nonce per request.
module DocsTurbo
  LAYOUT = <<~ERB.strip.freeze
    <%# app/views/layouts/application.html.erb %>
    <head>
      <%= csrf_meta_tags %>
      <%= csp_meta_tag %>
      <%= turbo_refresh_method_tag :morph %>
      <%= turbo_refresh_scroll_tag :preserve %>
      <%= lc_view_transition_meta_tag %>
      <%= stylesheet_link_tag "tailwind", "data-turbo-track": "reload" %>
      <%= javascript_inline_importmap_tag %>
      <%= lc_module_preload_tags %>
      <%= javascript_import_module_tag "application" %>
      <%= yield :head %>
    </head>
    <body>
      <%= yield %>
      <%= lc_modal_frame { yield :modal } %>
      <%= lc_toast_region id: "toasts", requests: true %>
      <%= lc_confirm_dialog %>
      <%= lc_hotkeys_dialog %>
      <%= lc_controller_preload_tags %>
    </body>
  ERB

  KEEP = <<~JS.strip.freeze
    // app/javascript/controllers/disclosure_controller.js
    import { Controller } from "@hotwired/stimulus"
    import { host } from "lostcoords/ui/helpers/host"

    export default class extends Controller {
      static targets = ["button", "panel"]

      connect() {
        this.releases = [
          host.keep(this.buttonTarget, ["aria-expanded"]),
          host.keep(this.panelTarget, ["hidden"]),
        ]
      }

      disconnect() {
        for (const release of this.releases) release()
      }

      toggle() {
        const open = this.panelTarget.hidden
        this.panelTarget.hidden = !open
        this.buttonTarget.setAttribute("aria-expanded", open)
      }
    }
  JS

  DIALOG_FRAME = <<~ERB.strip.freeze
    <%# The layout renders lc_modal_frame { yield :modal } once. %>
    <%= link_to "Settings", edit_settings_path, data: { turbo_frame: "modal" } %>

    <%# app/views/settings/edit.html.erb: the dialog, open as it arrives. On a visit of its own
        the page behind it renders with the frame filled in, at that page's address. %>
    <% content_for :modal, flush: true do %>
      <%= lc_dialog id: "settings", title: "Settings", trigger: false, open: true, page_url: project_path do %>
        …
      <% end %>
    <% end %>
    <%= turbo_frame_request? ? lc_modal_frame { yield :modal } : render(template: "projects/show") %>
  ERB

  PREPARE_REMOTE_DIALOG = <<~JS.freeze
    import {
      invalidateRemoteDialog,
      prepareRemoteDialog,
    } from "lostcoords/ui/helpers/remote_dialog"

    // Pass the Add expense link and the page controller's lifetime signal.
    export function prepareExpenseSheet(addExpense, signal) {
      const prepare = () => prepareRemoteDialog(addExpense, { ttl: 3000 })
      addExpense.addEventListener("pointerenter", prepare, { signal })
      addExpense.addEventListener("focus", prepare, { signal })

      // The app dispatches these when its mobile menu opens or a write succeeds.
      document.addEventListener("expenses:actions-open", prepare, { signal })
      document.addEventListener("expenses:saved", () => invalidateRemoteDialog(addExpense), {
        signal,
      })
    }
  JS

  CACHE = <<~ERB.strip.freeze
    <%# A flash message Turbo leaves out of the copy it keeps for Back. %>
    <%= tag.div notice, data: { turbo_temporary: true } if notice %>

    <%# A page Back always loads again, never from the copy (the layout yields :head). %>
    <% turbo_exempts_page_from_cache %>
  ERB

  LAZY = <<~ERB.strip.freeze
    <%# The frame loads activity_path once it reaches the screen. %>
    <%= lc_lazy_frame "activity", src: activity_path %>

    <%# app/views/activities/index.html.erb answers with a frame of the same id. %>
    <%= turbo_frame_tag "activity" do %>
      <%= render @activities %>
    <% end %>
  ERB

  INFINITE = <<~ERB.strip.freeze
    <%# app/views/places/index.html.erb answers every page. %>
    <%= lc_infinite_scroll "places", next: @pagy, items_attributes: { class: "grid gap-content" } do %>
      <%= render @places %>
    <% end %>
  ERB

  INFINITE_CONTROLLER = <<~RUBY.strip.freeze
    # app/controllers/places_controller.rb
    def index
      @pagy, @places = pagy(Place.order(:name))
      render partial: "places/list" if lc_infinite_scroll_page?("places")
    end
  RUBY

  POLL = <<~ERB.strip.freeze
    <%= turbo_frame_tag "build", src: build_path, refresh: :morph, data: { lc_poll: "15s" } %>
    <%= lc_lazy_frame "queue", src: queue_path, poll: "1m" %>
  ERB

  POLL_UNTIL = <<~ERB.strip.freeze
    <%# The frame polls while its content holds data-lc-poll, and stops once the import has finished. %>
    <%= turbo_frame_tag "import", src: import_path(@import), refresh: :morph do %>
      <%= tag.p @import.status, data: { lc_poll: ("5s" unless @import.finished?) } %>
    <% end %>
  ERB

  POLL_VISIT = <<~ERB.strip.freeze
    <%# An answer without the frame, a redirect or not, becomes a visit to it: the import's page once it has finished. %>
    <%= turbo_frame_tag "import", src: import_path(@import), data: { lc_poll: "5s", lc_poll_visit: "" } %>
  ERB

  TRANSITION = <<~ERB.strip.freeze
    <%# On the list: %>
    <%= link_to project_path(project) do %>
      <h3 data-lc-transition-name="project-<%= project.id %>"><%= project.name %></h3>
    <% end %>

    <%# On the project's page, the same name: %>
    <h1 data-lc-transition-name="project-<%= @project.id %>"><%= @project.name %></h1>
  ERB

  LIVE_SNAP_SHEET = <<~ERB.strip.freeze
    <%# Put the view transition tag in the layout's head. %>
    <%= lc_view_transition_meta_tag crossfade: true %>

    <%# Use :peek for results or :half for a place. %>
    <div id="places-map" data-turbo-permanent data-lc-transition-live></div>
    <%= lc_snap_sheet id: "places-sheet", until: :lg, snap: rest,
      handle_attributes: { aria: { label: "Resize the sheet" } } do |sheet| %>
      <%= sheet.body class: "p-inset" do %>
        <%= lc_heading heading, level: 1, size: :heading %>
        <%= yield %>
      <% end %>
    <% end %>
  ERB

  # A controller that connects after its dialog opened: the kit opened it (a frame's answer with
  # open: true, data-lc-dialog-open) before the controller's module arrived.
  LATE_DIALOG = <<~JS.strip.freeze
    // app/javascript/controllers/trip_form_controller.js, on a form inside an lc_dialog
    import { Controller } from "@hotwired/stimulus"
    import { registerDialog } from "lostcoords/ui/helpers/dialog"
    import { ask } from "lostcoords/ui/helpers/confirm"

    export default class extends Controller {
      connect() {
        this.dialog = this.element.closest("dialog")
        this.dialog.addEventListener("lc-dialog:open", this.register)
        if (this.dialog.open) this.register()
      }

      disconnect() {
        this.dialog.removeEventListener("lc-dialog:open", this.register)
      }

      // Escape, the backdrop, a swipe and the ✕ now ask this close.
      register = () => registerDialog(this.dialog, { close: this.close })

      close = async () => {
        if (this.element.hasAttribute("data-lc-dirty") && !(await ask("Discard this trip?", { accept: "Discard", destructive: true }))) return
        this.dialog.close()
      }
    }
  JS

  OPENERS = <<~ERB.strip.freeze
    <%# Any element opens a dialog by its id; the kit's own listener on the document does the rest. %>
    <%= lc_dialog id: "invite", title: "Invite people", trigger: false do %>…<% end %>
    <%= lc_button "Invite", data: { lc_dialog_open: "invite" } %>

    <%# One menu for every row: the host runs it from the document, each row's button opens it. %>
    <div data-lc-menu data-controller="rows" data-action="lc-menu:before-open->rows#fill">
      <% @expenses.each do |expense| %>
        <%= lc_icon_button "Actions for \#{expense.title}", icon: "ellipsis-horizontal", **lc_menu_trigger_attributes("expense-actions", data: { id: expense.id }) %>
      <% end %>
      <%= lc_menu id: "expense-actions", label: "Expense actions", trigger: false do %>
        <%= lc_menu_option "Edit", data: { rows_target: "edit" } %>
      <% end %>
    </div>
  ERB

  HOTKEYS = <<~ERB.strip.freeze
    <%= lc_button_link_to "Dashboard", dashboard_path, data: { lc_hotkey: "g d", lc_hotkey_group: "Go to" } %>
    <%= lc_button_to "Good", grade_path(card, grade: 3), data: { lc_hotkey: "3" } %>
    <%= lc_button "Send", type: :submit, data: { lc_hotkey: "Mod+Enter", lc_hotkey_fields: true } %>
  ERB

  IN_VIEW = <<~ERB.strip.freeze
    <%# data-lc-in-view is on the element while it is on screen. %>
    <div data-lc-in-view-watch data-lc-in-view-once class="motion-safe:opacity-0 motion-safe:in-data-lc-in-view:opacity-100 transition-opacity">…</div>
  ERB

  OPENERS_TSX = <<~TSX.strip.freeze
    {/* Any element opens a dialog by its id; the kit's own listener on the document does the rest. */}
    <LcDialog id="invite" title="Invite people" trigger={false}>…</LcDialog>
    <LcButton data-lc-dialog-open="invite">Invite</LcButton>
  TSX

  HOTKEYS_TSX = <<~TSX.strip.freeze
    <LcButtonLinkTo url="/dashboard" data-lc-hotkey="g d" data-lc-hotkey-group="Go to">Dashboard</LcButtonLinkTo>
    <LcButton type="submit" data-lc-hotkey="Mod+Enter" data-lc-hotkey-fields>Send</LcButton>
  TSX

  IN_VIEW_TSX = <<~TSX.strip.freeze
    {/* data-lc-in-view is on the element while it is on screen. */}
    <div data-lc-in-view-watch data-lc-in-view-once class="motion-safe:opacity-0 motion-safe:in-data-lc-in-view:opacity-100 transition-opacity">…</div>
  TSX

  # What each module an app may import gives it. The contract lists the same modules (a test holds
  # them equal); every other module under lostcoords/ui/helpers is the kit's own.
  JAVASCRIPT = {
    "@lostcoords/ui/jsx" => "SAFE: Symbol.for(\"lostcoords.html\"), the marker of HTML a JSX runtime writes as it is; connectLocale(() => locale, overrides?) and connectHost(() => host): what a render reads, called at render time; lcMenuTriggerAttributes(...) and lcPopoverTriggerAttributes(...): the attributes to spread on your own element that opens an LcMenu or LcPopover rendered with trigger={false}",
    "lostcoords/ui" => "started(): resolves once every behaviour the page asked for has started",
    "lostcoords/ui/helpers/announce" => "announce(text, politeness): says text to screen readers",
    "lostcoords/ui/helpers/catalog_picker" => "CatalogPicker: a controller to extend for a picker over a long catalog, in an lc_picker_panel",
    "lostcoords/ui/helpers/collapsible" => "delegateCollapsibles()",
    "lostcoords/ui/helpers/confirm" => "ask(message, { description, accept, destructive, anchor }) resolves to whether the person accepted; confirm for Turbo.config.forms.confirm",
    "lostcoords/ui/helpers/controller" => "LcController: the base of the kit's controllers (static attrs, static on, part, parts, listen, keepAttributes, setup, teardown, pageLeaving); see Writing a controller in the README",
    "lostcoords/ui/helpers/copy" => "delegateCopy()",
    "lostcoords/ui/helpers/dialog" => "openDialog(dialog, { anchor }), closeDialog(dialog), showDialog, registerDialog(dialog, { close, restoreFocus }), anchorDialog",
    "lostcoords/ui/helpers/disabled" => "guardDisabled()",
    "lostcoords/ui/helpers/dismiss_stack" => "registerDismissable({ element, close }): Escape, Back and a press outside close it; returns the release",
    "lostcoords/ui/helpers/drag" => "trackDrag(element, options) and project, nearest, rubberBand, pace, sheetDuration for a sheet of your own",
    "lostcoords/ui/helpers/floating_panel" => "FloatingPanel: a controller to extend for a trigger and a panel beside it; mark its panel `<div popover data-slot=\"panel\">` and ViewCheck lets it pass",
    "lostcoords/ui/helpers/focus" => "currentOpener, returnFocus and settleFocus, for an overlay of your own",
    "lostcoords/ui/helpers/host" => "host: keep(element, names) keeps attributes through a render and returns the release; visit(url) goes through the page's host; lc:leave and lc:arrive on document carry detail.target",
    "lostcoords/ui/helpers/in_view" => "delegateInView()",
    "lostcoords/ui/helpers/keyboard" => "keyboardInset(): what a phone's on-screen keyboard takes of the screen, as { keyboard, covered, height }; watchKeyboard(callback): calls back when that changes, for a surface of your own fixed to the bottom edge",
    "lostcoords/ui/helpers/modal_frame" => "showAddress(url): the address bar and Turbo take url as the page shown",
    "lostcoords/ui/helpers/panels" => "panelFor(element): the menu or popover around element (open, close, toggle, isOpen); delegatePanels()",
    "lostcoords/ui/helpers/place" => "place(panel, anchor, options): places a panel beside its anchor; returns the release",
    "lostcoords/ui/helpers/remote_dialog" => "prepareRemoteDialog(opener, { ttl }), invalidateRemoteDialog(opener): prepare or discard a remote body GET",
    "lostcoords/ui/helpers/requests" => "reportRequestFailure(element, { kind, status, url, retry }); showRevertedToast(); delegateRequests()",
    "lostcoords/ui/helpers/root_language" => "guardRootLanguage()",
    "lostcoords/ui/helpers/snap_sheet" => "isDrawnAsSheet(element), restingHeight(element), settleSheet(element, rest, { from }): moves a snap sheet to a rest, only from the rests in from",
    "lostcoords/ui/helpers/theme" => "setTheme(choice), themeChoice(), resolveTheme(choice)",
    "lostcoords/ui/helpers/tooltip" => "delegateTooltips()",
    "lostcoords/ui/helpers/top_layer" => "showPopover(element), hidePopover(element)",
    "lostcoords/ui/helpers/viewport" => "isSheetViewport(), prefersReducedMotion()"
  }.freeze

  CSP = <<~RUBY.strip.freeze
    # config/initializers/content_security_policy.rb
    Rails.application.configure do
      config.content_security_policy do |policy|
        policy.script_src :self
      end
      config.content_security_policy_nonce_generator = ->(request) { SecureRandom.base64(16) }
      config.content_security_policy_nonce_directives = %w[script-src]
    end
  RUBY
end
