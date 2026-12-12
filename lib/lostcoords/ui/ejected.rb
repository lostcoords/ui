module Lostcoords::Ui
  # A component an app took over with `bin/rails g lostcoords_ui:eject <component>`: its helper file,
  # stylesheets and controllers copied into the app, which the kit then loads in place of its own.
  #
  #   lib/lostcoords_ui/ejected/badge_helper.rb               the helper file; Helpers includes it after the kit's, so its lc_badge wins
  #   app/assets/tailwind/lostcoords_ui/ejected/badge.css     Stylesheets.write imports it in place of components/badge.css
  #   app/javascript/controllers/lc_sheet_controller.js       replaces the kit's lc-sheet by its name
  #
  # The copy of the helper file is the kit's with each module wrapped in Lostcoords::Ui::Ejected, so
  # it declares its own options (a second Badge, beside the kit's) and the kit's other helpers keep
  # their own. Edit the copies; nothing else in the app changes. A server that reloads code loads an
  # edited copy on the next request, and Component.for answers with the copy's options.
  module Ejected
    HELPERS = "lib/lostcoords_ui/ejected".freeze
    STYLESHEETS = "app/assets/tailwind/lostcoords_ui/ejected".freeze
    CONTROLLERS = "app/javascript/controllers".freeze
    SPECS = "lib/lostcoords_ui/ejected/spec".freeze

    # What ejecting a component copies: helper, the kit's helper file (it holds every component in
    # it); components, those it declares; stylesheets, "components/badge"; controllers, "lc_sheet_controller.js".
    Plan = Data.define(:helper, :components, :stylesheets, :controllers)

    extend self

    # The plan for a component named by its helper (lc_badge), its name (badge) or its module (Badge).
    def plan(name)
      key = name.to_s.underscore.delete_prefix("lc_")
      component = Component.all.find { it.helpers.include?(:"lc_#{key}") || it.name.demodulize.underscore == key }
      raise ArgumentError, "#{name.inspect} is no component of the kit; name one by its helper, such as lc_badge" unless component

      file = Object.const_source_location(component.name).first
      kit = Engine.root.join("app/helpers/lostcoords/ui").to_s
      unless file.start_with?(kit) && File.basename(file) != "support_helper.rb"
        raise ArgumentError, "#{component.helpers.first || key} can't be ejected: it is built into the kit's helpers (support_helper.rb), which every component uses"
      end

      components = Component.all.select { Object.const_source_location(it.name).first == file }
      require "lostcoords/ui/stylesheets"
      controllers = components.flat_map { it.surface.fetch(:controllers) }.uniq.map { "#{it.tr("-", "_")}_controller.js" }
      controllers.select! { Engine.root.join("packages/ui/js/controllers", it).file? }
      Plan.new(helper: file, components:, stylesheets: components.flat_map { Stylesheets.owned_by(it) }.uniq.sort, controllers: controllers.sort)
    end

    # Includes the app's copies of helper files into base, after the kit's, so their helpers win.
    # Loading them again (reload) redeclares their options and redefines their methods in the
    # modules base already includes.
    def include_helpers(base, root = app_root)
      return unless root

      Dir[File.join(root, HELPERS, "*_helper.rb")].sort.each do |path|
        load path
        base.include const_get(File.basename(path, ".rb").camelize)
      end
    end

    # The copies as the app has them now, for a server that reloads code: an edited copy takes effect
    # on the next request, and one that was ejected after the server started is picked up.
    def reload(base, root = app_root)
      Component.all.reject! { it.name.start_with?("#{name}::") }
      include_helpers(base, root)
    end

    # Where the app keeps its copy of a component's spec/components file, which its ejected helper reads.
    def spec_path(file) = (File.join(app_root, SPECS, file) if app_root)

    # The app's copy of a kit stylesheet ("components/badge"), if it took the component over.
    def stylesheet(root, file)
      path = File.join(root, STYLESHEETS, "#{File.basename(file)}.css")
      path if file.start_with?("components/") && File.file?(path)
    end

    # The kit's helper file as the app's copy: its modules inside Lostcoords::Ui::Ejected, and no
    # require_relative of the kit's other helpers, which Helpers has loaded before it.
    def helper_source(source)
      body = source.sub(/^module Lostcoords::Ui\n/, "").sub(/^end\s*\z/, "").gsub(/^require_relative .*\n/, "").sub(/\A\s*\n/, "").gsub(/^(?=.)/, "  ")
      "module Lostcoords::Ui\n  module Ejected\n#{body.rstrip}\n  end\nend\n"
    end

    private
      def app_root = (Rails.root if defined?(Rails) && Rails.respond_to?(:root))
  end
end
