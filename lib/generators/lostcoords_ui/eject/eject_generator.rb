require "rails/generators"
require "lostcoords/ui/ejected"

module LostcoordsUi
  module Generators
    # bin/rails g lostcoords_ui:eject lc_badge copies a component's helper file, stylesheets and
    # controllers into the app, which the kit then loads in place of its own (Lostcoords::Ui::Ejected).
    # Nothing else in the app changes, except that its stylesheet imports the components file, the one
    # that can swap a kit stylesheet for the app's copy.
    class EjectGenerator < Rails::Generators::Base
      desc "Copy a component's helper, stylesheets and controllers into the app, to change them there; the kit loads the app's copies in place of its own"
      source_root Lostcoords::Ui::Engine.root.to_s
      argument :component, type: :string, desc: "The component's helper, such as lc_badge"

      def copy_helper
        create_file File.join(Lostcoords::Ui::Ejected::HELPERS, File.basename(plan.helper)), Lostcoords::Ui::Ejected.helper_source(File.read(plan.helper))
      end

      # The options, names and parts of a component moved to spec/ are in its file, which the copy reads.
      def copy_specs
        plan.components.each do |component|
          next unless Lostcoords::Ui::Spec.exist?(component.name.demodulize)

          copy_file Lostcoords::Ui::Spec.path(component.name.demodulize).delete_prefix("#{Lostcoords::Ui::Engine.root}/"), File.join(Lostcoords::Ui::Ejected::SPECS, "#{component.name.demodulize.underscore}.yml")
        end
      end

      def copy_stylesheets
        plan.stylesheets.each do |file|
          copy_file "packages/ui/css/#{file}.css", File.join(Lostcoords::Ui::Ejected::STYLESHEETS, "#{File.basename(file)}.css")
        end
      end

      def copy_controllers
        plan.controllers.each do |file|
          copy_file "packages/ui/js/controllers/#{file}", File.join(Lostcoords::Ui::Ejected::CONTROLLERS, file)
        end
      end

      # Only the components file swaps a stylesheet; the kit's one file imports its own.
      def import_components_stylesheet
        return unless plan.stylesheets.any? && File.file?(File.join(destination_root, "app/assets/tailwind/application.css"))

        gsub_file "app/assets/tailwind/application.css", %r{builds/tailwind/lostcoords_ui\.css(?=["'])}, "builds/tailwind/lostcoords_ui_components.css"
      end

      def report
        helpers = plan.components.flat_map(&:helpers).map(&:to_s).sort
        say "\nEjected #{helpers.join(", ")} (the helper file holds them all)."
        say "Edit #{Lostcoords::Ui::Ejected::HELPERS}/#{File.basename(plan.helper)} (and #{Lostcoords::Ui::Ejected::SPECS}/ for its options and names), #{plan.stylesheets.map { "#{Lostcoords::Ui::Ejected::STYLESHEETS}/#{File.basename(it)}.css" }.join(", ").presence || "no stylesheet"}"\
          "#{" and app/javascript/controllers/#{plan.controllers.join(", ")}" if plan.controllers.any?}; a server that reloads code picks a change up on the next request."
        say "The kit loads these in place of its own: its helpers include the copy last, the stylesheet imports it for the kit's, and a controller of the same name replaces the kit's. The helper's options are the copy's: it declares its own, which ViewCheck and the reference read in place of the kit's."
      end

      private
        def plan = @plan ||= Lostcoords::Ui::Ejected.plan(component)
    end
  end
end
