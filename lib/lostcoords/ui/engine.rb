module Lostcoords::Ui
  class Engine < ::Rails::Engine
    isolate_namespace Lostcoords::Ui

    # The selectors an app's stylesheet may keep, each with the reason, for assert_lc_stylesheet and
    # bin/rails lostcoords_ui:check_stylesheet: { "::selection" => "why it names every element" }.
    config.lostcoords_ui = ActiveSupport::OrderedOptions.new
    config.lostcoords_ui.stylesheet_allow = {}
    # The motion findings an app's stylesheet may keep, each with the reason, for assert_lc_motion and
    # bin/rails lostcoords_ui:check_motion: { "linear:.toast-bar" => "a progress bar" }.
    config.lostcoords_ui.motion_allow = {}
    # The components an app renders, by helper (%i[lc_button lc_dialog]), for a stylesheet with only
    # theirs: bin/rails tailwindcss:build writes app/assets/builds/tailwind/lostcoords_ui_components.css
    # from it (Lostcoords::Ui::Stylesheets). :all writes every component's.
    config.lostcoords_ui.components = :all

    # Menus and popovers always run from the document (helpers/panels) since 0.24.0, which removed
    # the setting that chose: an app that still sets it fails to boot, saying what to do.
    config.after_initialize do |app|
      next unless app.config.lostcoords_ui.key?(:delegated_panels)

      raise ArgumentError, "config.lostcoords_ui.delegated_panels was removed in 0.24.0; menus and popovers always run from the document, so delete the setting"
    end

    initializer "lostcoords.ui.assets" do |app|
      next unless app.config.respond_to?(:assets)

      app.config.assets.paths << root.join("app/javascript")
    end

    initializer "lostcoords.ui.importmap", before: "importmap" do |app|
      next unless app.config.respond_to?(:importmap)

      app.config.importmap.paths << root.join("config/importmap.rb")
      app.config.importmap.cache_sweepers << root.join("app/javascript")
    end

    # The kit pins its modules one by one (config/importmap.rb), so a module added while the server
    # runs needs the map drawn again: a change to the kit's scripts reloads the app, and importmap
    # draws every map again on each reload.
    initializer "lostcoords.ui.importmap_reloader" do |app|
      next unless app.config.respond_to?(:importmap) && app.config.enable_reloading

      scripts = app.config.file_watcher.new([], root.join("app/javascript/lostcoords/ui").to_s => %w[js]) { }
      app.reloaders << scripts
      app.reloader.to_run { scripts.execute_if_updated }
    end

    # The emoji picker's catalog. The route is prepended, so a host's catch-all can't shadow it.
    initializer "lostcoords.ui.routes" do |app|
      app.routes.prepend do
        get "/lostcoords/ui/emoji/:locale/:version", to: "lostcoords/ui/emoji_catalog#show", as: :lostcoords_ui_emoji_catalog, format: false, constraints: { version: %r{[^/]+} }
      end
    end

    initializer "lostcoords.ui.deprecator" do |app|
      app.deprecators[:lostcoords_ui] = Deprecation.deprecator
    end

    initializer "lostcoords.ui.helpers" do
      ActiveSupport.on_load(:action_view) do
        include Lostcoords::Ui::Helpers
        Lostcoords::Ui::Ejected.include_helpers(self)
      end
    end

    # An ejected helper file the app edits, or ejects while the server runs, loads on the next request.
    initializer "lostcoords.ui.ejected_reloader" do |app|
      next unless app.config.enable_reloading

      copies = app.config.file_watcher.new([], app.root.join(Ejected::HELPERS).to_s => %w[rb]) { Ejected.reload(ActionView::Base, app.root.to_s) }
      app.reloaders << copies
      app.reloader.to_run { copies.execute_if_updated }
    end

    # turbo_stream.lc_announce, where the app has turbo-rails.
    initializer "lostcoords.ui.turbo_streams" do
      ActiveSupport.on_load(:turbo_streams_tag_builder) { include Lostcoords::Ui::TurboStreams }
    end

    # lc_validating? and lc_touched_fields in every controller and view.
    initializer "lostcoords.ui.validation" do
      ActiveSupport.on_load(:action_controller) { include Lostcoords::Ui::Validation }
    end

    # lc_infinite_scroll_page? in every controller and view.
    initializer "lostcoords.ui.requests" do
      ActiveSupport.on_load(:action_controller) { include Lostcoords::Ui::Requests }
    end
  end
end
