module Lostcoords::Ui
  class Engine < ::Rails::Engine
    isolate_namespace Lostcoords::Ui

    # What the app's checks accept, each with the reason (Lostcoords::Ui::Allow): the check, a colon and
    # the key the check prints, read by every assert_lc_* and its rake task. stylesheet_allow and
    # motion_allow still work in 0.26, with a deprecation.
    #   config.lostcoords_ui.allow = { "views:app/views/x.html.erb:kit_class" => "why", "motion:linear:.bar" => "a progress bar" }
    config.lostcoords_ui = ActiveSupport::OrderedOptions.new
    config.lostcoords_ui.allow = {}
    # The components an app renders, by helper (%i[lc_button lc_dialog]), for a stylesheet with only
    # theirs: bin/rails tailwindcss:build writes app/assets/builds/tailwind/lostcoords_ui_components.css
    # from it (Lostcoords::Ui::Stylesheets). :all writes every component's.
    config.lostcoords_ui.components = :all

    # Menus and popovers always run from the document (helpers/panels) since 0.24.0, which removed
    # the setting that chose: an app that still sets it fails to boot, saying what to do.
    # An allow entry no check reads, or without a reason, fails the boot rather than silently doing nothing.
    config.after_initialize { |app| Allow.validate!(app.config.lostcoords_ui.allow) }

    config.after_initialize do |app|
      next unless app.config.lostcoords_ui.key?(:delegated_panels)

      raise ArgumentError, "config.lostcoords_ui.delegated_panels was removed in 0.24.0; menus and popovers always run from the document, so delete the setting"
    end

    initializer "lostcoords.ui.assets" do |app|
      next unless app.config.respond_to?(:assets)

      app.config.assets.paths << root.join("packages/ui/js")
    end

    # The kit's modules are served under their own logical paths (helpers/drag.js, index.js), so a
    # host script at the same path would be served in a kit module's place and break it without a
    # word. Each must resolve to the kit's file. A controller is the exception: a host's
    # controllers/lc_*.js replaces the kit's on purpose.
    config.after_initialize do |app|
      next unless app.respond_to?(:assets) && app.assets.respond_to?(:load_path)

      shadowed = Engine.shadowed_scripts(app.assets.load_path)
      next if shadowed.empty?

      raise "lostcoords-ui: these host scripts take the place of the kit's modules of the same name; rename them:\n" \
        "#{shadowed.map { |host, kit| "  #{host} (the kit's #{kit})" }.join("\n")}"
    end

    # [host file, logical path] for each kit module, other than a controller, that load_path finds
    # somewhere else first.
    def self.shadowed_scripts(load_path, scripts = root.join("packages/ui/js"))
      Dir[scripts.join("**/*.js")].sort.filter_map do |file|
        logical = Pathname(file).relative_path_from(scripts).to_s
        next if logical.start_with?("controllers/")

        found = load_path.find(logical)
        [ found.path.to_s, logical ] if found && found.path.to_s != file
      end
    end

    initializer "lostcoords.ui.importmap", before: "importmap" do |app|
      next unless app.config.respond_to?(:importmap)

      app.config.importmap.paths << root.join("config/importmap.rb")
      app.config.importmap.cache_sweepers << root.join("packages/ui/js")
    end

    # The kit pins its modules one by one (config/importmap.rb), so a module added while the server
    # runs needs the map drawn again: a change to the kit's scripts reloads the app, and importmap
    # draws every map again on each reload.
    initializer "lostcoords.ui.importmap_reloader" do |app|
      next unless app.config.respond_to?(:importmap) && app.config.enable_reloading

      scripts = app.config.file_watcher.new([], root.join("packages/ui/js").to_s => %w[js]) { }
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
