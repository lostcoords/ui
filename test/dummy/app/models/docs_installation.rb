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
