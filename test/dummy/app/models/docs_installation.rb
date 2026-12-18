module DocsInstallation
  LAYOUT = <<~ERB.strip.freeze
    <%= stylesheet_link_tag "tailwind", "data-turbo-track": "reload" %>
    <%= javascript_importmap_tags %>
  ERB
  CONTROLLERS = <<~JS.strip.freeze
    // app/javascript/application.js
    import "@hotwired/turbo-rails"
    import "controllers"
    import "lostcoords/ui"

    // app/javascript/controllers/index.js
    import { lazyLoadControllersFrom } from "@hotwired/stimulus-loading"
    import { application } from "controllers/application"

    lazyLoadControllersFrom("controllers", application)
  JS
  ONCE = <<~ERB.strip.freeze
    <%# app/views/layouts/application.html.erb, before </body> %>
    <%= lc_toast_region %>
    <%= lc_confirm_dialog %>
    <%= lc_hotkeys_dialog %>  <%# on pages with keyboard shortcuts %>
  ERB
  FIRST_COMPONENT = '<%= lc_button "Create project", icon: "plus" %>'.freeze
  # The TypeScript path: JSX components rendered on a server, with htmx in the browser.
  TS_INSTALL = "bun add @lostcoords/ui htmx.org @hotwired/stimulus".freeze
  TS_STYLESHEET = <<~CSS.strip.freeze
    @import "tailwindcss";
    @import "@lostcoords/ui/css";
  CSS
  TS_ENTRY = <<~TS.strip.freeze
    // app/client.ts
    import "htmx.org"
    import "@lostcoords/ui/hosts/htmx"
  TS
  TS_BUILD = "bun build app/client.ts --splitting --outdir public/assets".freeze
  TS_LAYOUT = <<~TSX.strip.freeze
    // app/layout.tsx
    import { LcToastRegion } from "@lostcoords/ui/jsx"

    <body hx-boost="true">
      {children}
      <LcToastRegion id="lc-toasts" requests />
      <script type="module" src="/assets/client.js"></script>
    </body>
  TSX
  TS_FIRST_COMPONENT = %(<LcButton icon="plus" hx-post="/projects">Create project</LcButton>).freeze
  TS_CONNECT = <<~TS.strip.freeze
    import { connectHost, connectLocale } from "@lostcoords/ui/jsx"

    connectLocale(() => request.locale)
    connectHost(() => ({ path: request.path, query: request.query, catalogPath: "/emoji/catalog.json" }))
  TS
  TS_TSF = <<~TS.strip.freeze
    // config/app.ts
    import { lostcoordsUi } from "@lostcoords/ui/tsf"

    export const application = new App({ routes: router, root: `${import.meta.dir}/..`, plugins: [lostcoordsUi()] })
  TS
  TS_CHECK = "bunx lc-check".freeze
  TS_AGENTS = "bunx lc-check --agents".freeze
  ALLOW_BROWSER = <<~RUBY.strip.freeze
    class ApplicationController < ActionController::Base
      allow_browser versions: Lostcoords::Ui::BROWSERS
    end
  RUBY

  # The versions Rails' allow_browser versions: :modern lets in that are below the kit's floor:
  # "Safari 17.2 to 17.4", "Chrome 120 and 121".
  def self.modern_lets_through
    ActionController::AllowBrowser::BrowserBlocker::SETS[:modern].filter_map do |browser, from|
      floor = Lostcoords::Ui::BROWSERS[browser]
      next unless from && floor && from < floor

      last = floor.is_a?(Float) ? (floor - 0.1).round(1) : floor - 1
      step = from.is_a?(Float) ? 0.1 : 1
      upto = if last == from then "" elsif (from + step).round(1) == last then " and #{last}" else " to #{last}" end
      "#{browser.to_s.capitalize} #{from}#{upto}"
    end
  end

  def self.stylesheet
    <<~CSS
      @import "tailwindcss";
      @import "../builds/tailwind/lostcoords_ui.css";
    CSS
  end
end
