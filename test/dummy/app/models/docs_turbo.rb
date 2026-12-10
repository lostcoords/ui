# The code on the Turbo guide: the layout's tags, a controller that keeps its state through a morph,
# frames that load, scroll and poll, and a Content Security Policy with a nonce per request.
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
      <%= lc_toast_region id: "toasts", requests: true %>
      <%= lc_confirm_dialog %>
      <%= lc_controller_preload_tags %>
    </body>
  ERB

  KEEP = <<~JS.strip.freeze
    // app/javascript/controllers/disclosure_controller.js
    import { Controller } from "@hotwired/stimulus"
    import { keepThroughMorph } from "lostcoords/ui/helpers/morph"

    export default class extends Controller {
      static targets = ["button", "panel"]

      connect() {
        this.releases = [
          keepThroughMorph(this.buttonTarget, ["aria-expanded"]),
          keepThroughMorph(this.panelTarget, ["hidden"]),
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
    <%# The page: an empty frame, and a link that loads into it. %>
    <turbo-frame id="modal"></turbo-frame>
    <%= link_to "Settings", edit_settings_path, data: { turbo_frame: "modal" } %>

    <%# app/views/settings/edit.html.erb: the frame, with the dialog open. %>
    <turbo-frame id="modal">
      <%= lc_dialog id: "settings", title: "Settings", trigger: false, open: true do %>
        …
      <% end %>
    </turbo-frame>
  ERB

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

  POLL = <<~ERB.strip.freeze
    <%= turbo_frame_tag "build", src: build_path, refresh: :morph, data: { lc_poll: "15s" } %>
    <%= lc_lazy_frame "queue", src: queue_path, poll: "1m" %>
  ERB

  TRANSITION = <<~ERB.strip.freeze
    <%# On the list: %>
    <%= link_to project_path(project) do %>
      <h3 data-lc-transition-name="project-<%= project.id %>"><%= project.name %></h3>
    <% end %>

    <%# On the project's page, the same name: %>
    <h1 data-lc-transition-name="project-<%= @project.id %>"><%= @project.name %></h1>
  ERB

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
