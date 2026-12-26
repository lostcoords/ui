require "prism"
require "set"

module Lostcoords::Ui
  # The kit's stylesheet for an app that renders only some components: the core (theme, base,
  # utilities, context) and the component stylesheets those components and everything they render
  # need, in engine.css's order, so the cascade is the full stylesheet's.
  #
  #   config.lostcoords_ui.components = %i[lc_button lc_card lc_dialog lc_input]
  #
  #   Stylesheets.files(%i[lc_dialog])     # => ["components/button", "components/dialog", …]
  #   Stylesheets.write(Rails.root, config.lostcoords_ui.components)
  #   Stylesheets.used(source)             # what a view or script of the app asks for
  #
  # What a component needs is read from the kit's Ruby: the lc-* classes and data-slot names its
  # helpers write, its builders' parts, and the helpers they call, however deep. A class or slot is
  # styled by the stylesheet named after it (lc-icon-button--glass: icon-button.css), or else by the
  # ones with a rule that starts from it: lc-spinner by feedback.css, whose `.lc-spinner` styles
  # every spinner, and not by lazy-frame.css, whose `.lc-infinite-scroll … .lc-spinner` styles one
  # in a list that lazy-frame.css is there for anyway.
  module Stylesheets
    ROOT = Engine.root.join("packages/ui/css")
    ENGINE = Engine.root.join("app/assets/tailwind/lostcoords_ui/engine.css")
    SOURCES = [ *Engine.root.glob("app/helpers/lostcoords/ui/*.rb"), Engine.root.join("lib/lostcoords/ui/parts.rb"), Engine.root.join("lib/lostcoords/ui/form_builder.rb") ].map(&:to_s).freeze
    FORM_BUILDER = Engine.root.join("lib/lostcoords/ui/form_builder.rb").to_s
    # The file tailwindcss:build writes, for an app that imports only its components.
    ENTRY = "app/assets/builds/tailwind/lostcoords_ui_components.css"
    # The other entries are the same files Rails and npm ship. bin/spec resolves the controls'
    # dependencies once so neither a host build nor the npm release needs to walk the helpers.
    OPTIONAL = %w[controls document].freeze
    CONTROLS = %i[
      lc_button lc_button_to lc_button_link_to lc_icon_button lc_icon_button_to lc_icon_button_link_to lc_link
      lc_toggle lc_toggle_to lc_toggle_group lc_toggle_group_item
      lc_toast_region lc_toast
      lc_form_with lc_form_steps lc_field lc_fieldset lc_error_summary
      lc_input lc_textarea lc_select lc_select_trigger lc_checkbox lc_radio lc_switch lc_choice_group
      lc_stepper lc_rating lc_tag_input lc_file_drop lc_combobox lc_combobox_results lc_combobox_option
    ].freeze
    NAME = /lc-[a-z][\w-]*/
    SLOT = /data-slot=["']([\w-]+)["']/
    CLASS_ATTRIBUTE = /class=["']([^"']*)["']/

    # A method of the kit's Ruby: its file, its class, and the strings, calls and constants in it.
    Definition = Data.define(:file, :owner, :name, :strings, :calls, :constants)

    extend self

    # Every stylesheet engine.css imports, in its order: "theme", "base", "components/avatar", …
    def all = @all ||= ENGINE.read.scan(%r{^@import "\.\./\.\./\.\./\.\./packages/ui/css/(.+)\.css";}).flatten.freeze

    def core = all.reject { |file| file.start_with?("components/") }

    # The stylesheets the components need, core included, in engine.css's order. :all is every one.
    def files(components)
      return all if components == :all

      needed = Array(components).flat_map do |helper|
        raise ArgumentError, "#{helper.inspect} is no lostcoords-ui helper" unless helpers.include?(helper.to_sym)

        styled_by(names_of(methods_named(helper.to_s)) + surface(Component.for(helper)))
      end
      chosen = core + unclaimed + needed
      # A dependency may itself use a utility or variable from another component.
      chosen.each { |file| chosen.concat(dependencies.fetch(file) - chosen) }
      all & chosen
    end

    # The stylesheets a view, helper or script of an app asks for: the helpers it calls, the form
    # builder methods it may call (a `.select` of another object counts too) and the lc-* classes it
    # writes.
    def used(source)
      called = source.scan(/\b(lc_\w+)\b/).flatten.uniq.select { |name| helpers.include?(name.to_sym) }.flat_map { |name| methods_named(name) }
      built = ((source.scan(/\.(\w+)\b/) + source.scan(/\bas: :(\w+)/)).flatten.uniq & form_builder_methods).flat_map { |name| by_name.fetch(name, []).select { it.file == FORM_BUILDER } }
      styled_by(names_of(called + built) + source.scan(NAME))
    end

    # The stylesheets an app's source asks for: its views, helpers, components and scripts.
    def used_by_app(root)
      app_sources(root).flat_map { |path| used(File.read(path)) }.uniq
    end

    # The helpers to name in config.lostcoords_ui.components for the app's source: those it calls,
    # and one for each stylesheet it needs beyond theirs (a form builder control, a class it writes).
    def used_helpers(root)
      called = app_sources(root).flat_map { |path| File.read(path).scan(/\b(lc_\w+)\b/).flatten }.uniq.map(&:to_sym).select { helpers.include?(it) }
      helpers = called + helpers_for(used_by_app(root) - files(called)).values.filter_map(&:first)
      helpers.uniq.select { (files([ it ]) - core - unclaimed).any? }.sort
    end

    # The stylesheets the app's source needs that its components leave out, each with the helpers
    # that bring it in.
    def missing(root, components)
      return {} if components == :all

      helpers_for(used_by_app(root) - files(components))
    end

    # The helpers whose own stylesheets include each of files: what to add to the config for it.
    def helpers_for(files)
      files.to_h do |file|
        owners = Component.all.select { |component| styled_by(surface(component)).include?(file) }
        [ file, owners.map { it.helpers.first }.uniq ]
      end
    end

    # The stylesheets the lc-* classes and data-slot values of rendered HTML need, beyond the core.
    def rendered(html)
      names = html.scan(CLASS_ATTRIBUTE).flatten.flat_map(&:split).grep(/\Alc-/)
      slots = html.scan(SLOT).flatten.map { "slot:#{it}" }
      styled_by(names + slots) - core
    end

    def controls
      <<~CSS
        /* Generated by bin/spec from Lostcoords::Ui::Stylesheets::CONTROLS. */
        #{files(CONTROLS).map { |file| %(@import "./#{file}.css";) }.join("\n")}
      CSS
    end

    # Write the optional entries beside the configured component selection.
    def write(root, components)
      path = Pathname(root).join(ENTRY)
      path.dirname.mkpath
      path.dirname.join("lostcoords_ui_controls.css").write(imports(root, CONTROLS))
      path.dirname.join("lostcoords_ui_document.css").write(%(@import "#{ROOT.join("document.css")}";\n))
      path.write(<<~CSS)
        /* Written by lostcoords-ui before every Tailwind build from config.lostcoords_ui.components; do not edit. */
        #{imports(root, components)}
      CSS
      path
    end

    # The component stylesheets that style a component's own classes and slots.
    def owned_by(component) = styled_by(surface(component)) - core

    # The stylesheets that style any of names: lc-* classes, and data-slot values as "slot:name".
    def styled_by(names)
      names.uniq.flat_map { |name| home(name) }.uniq
    end

    private
      def imports(root, components)
        files(components).map do |file|
          path = Ejected.stylesheet(root, file) || ROOT.join("#{file}.css")
          %(@import "#{path}";)
        end.join("\n")
      end

      def app_sources(root) = Dir.glob(%w[views helpers components javascript models controllers].map { "#{root}/app/#{it}/**/*.{erb,haml,slim,rb,js,jsx,ts,tsx,html}" })

      def helpers = @helpers ||= Component.all.flat_map(&:helpers).to_set

      def form_builder_methods = @form_builder_methods ||= FormBuilder.public_instance_methods(false).map(&:to_s)

      # Component stylesheets no component's classes or slots lead to; always included.
      def unclaimed
        @unclaimed ||= begin
          claimed = Component.all.flat_map { |component| styled_by(surface(component)) }
          all.select { it.start_with?("components/") } - claimed
        end
      end

      # A component's own classes, and its slots as "slot:name".
      def surface(component) = component.surface.fetch(:classes) + component.surface.fetch(:slots).map { "slot:#{it}" }

      # The stylesheet named after the class or slot, else the ones with a rule that starts from it.
      # A class written in parts ("lc-button--" before an interpolated size) is each it begins.
      def home(name)
        (@homes ||= {})[name] ||= find_home(name)
      end

      def find_home(name)
        if name.end_with?("-")
          return stylesheets.values.flat_map { it.fetch(:mentions).grep(/\A#{Regexp.escape(name)}/) }.uniq.flat_map { home(it) }.uniq
        end

        # A utility belongs to its definition, even when other components mention
        # its class in a compound selector to opt out of their default styles.
        utilities = stylesheets.select { |_, css| css.fetch(:utilities).include?(name) }.keys
        return utilities if utilities.any?

        bare = name.delete_prefix("slot:").delete_prefix("lc-")
        own = stylesheets.select { |file, css| base = file.delete_prefix("components/"); (bare == base || bare.start_with?("#{base}-")) && css.fetch(:mentions).include?(name) }.keys.max_by(&:size)
        own ? [ own ] : stylesheets.select { |_, css| css.fetch(:starts).include?(name) }.keys
      end

      # An @apply needs the stylesheet defining its utility. A var() without a fallback
      # likewise needs its root definition: nav-list.css positions its dock with dock.css's
      # offsets. Local overrides and optional variables don't pull in unrelated components.
      def dependencies
        @dependencies ||= begin
          sources = all.to_h { |file| [ file, ROOT.join("#{file}.css").read.gsub(%r{/\*.*?\*/}m, "") ] }
          defined = sources.flat_map do |file, css|
            utilities = css.scan(/@utility ([\w-]+)/).flatten
            roots = css.scan(/:root\s*\{([^{}]*)\}/).flatten
            variables = roots.flat_map { it.scan(/(--lc-[\w-]+)\s*:/).flatten }
            (utilities + variables).map { [ it, file ] }
          end.to_h
          sources.to_h do |file, css|
            utilities = css.scan(/@apply ([^;}]+)/).flatten.flat_map(&:split).map { it.split(":").last.delete_prefix("!").delete_suffix("!") }
            variables = css.scan(/var\(\s*(--lc-[\w-]+)\s*\)/).flatten
            needed = (utilities + variables).filter_map { defined[it] }.uniq - [ file ]
            [ file, needed.select { it.start_with?("components/") } ]
          end
        end
      end

      # Each component stylesheet's names (lc-* classes, and data-slot values as "slot:name"): every
      # one it mentions, and those a rule's selector starts from once its nesting is resolved.
      def stylesheets
        @stylesheets ||= all.select { it.start_with?("components/") }.to_h do |file|
          css = ROOT.join("#{file}.css").read.gsub(%r{/\*.*?\*/}m, "")
          utilities = css.scan(/@utility (#{NAME})/o).flatten
          [ file, { mentions: (names_in(css) + utilities).to_set, starts: starts(css).to_set, utilities: utilities.to_set } ]
        end
      end

      def names_in(selector) = selector.scan(/\.(#{NAME})|\[data-slot[~|^$*]?=["']?([\w-]+)/o).map { |name, slot| name || "slot:#{slot}" }

      # The first name in each selector of each rule, with the rules it nests in: `.lc-card { & >
      # .lc-button {} }` starts from lc-card only.
      def starts(css)
        found = []
        parents = [ [ nil ] ]
        prelude = +""
        css.each_char do |character|
          case character
          when "{"
            selector = prelude.strip
            firsts = if selector.start_with?("@") then parents.last
            else
              selector.split(",").flat_map do |alternative|
                before, nested, after = alternative.partition("&")
                parents.last.map { |parent| nested.empty? ? parent || names_in(before).first : names_in(before).first || parent || names_in(after).first }
              end
            end
            found.concat(firsts.compact) unless selector.start_with?("@")
            parents.push(firsts)
            prelude = +""
          when "}"
            parents.pop
            prelude = +""
          when ";"
            prelude = +""
          else
            prelude << character
          end
        end
        found
      end

      # The lc-* classes and slots the methods write, with those of every method they call; a kit
      # helper's are every one its component declares (lc_class builds its modifiers).
      def names_of(start)
        seen = Set.new
        pending = start.dup
        names = []
        while (method = pending.shift)
          next unless seen.add?(method)

          component = Component.for(method.name) if method.name.start_with?("lc_")
          names.concat(surface(component)) if component
          # A root or piece written from a component's table (lc_root, lc_element, lc_piece) names its class in the table, not in a string.
          method.constants.each { |constant| names.concat(surface(tabled[constant])) if tabled.key?(constant) }
          method.strings.each do |string|
            names.concat(string.scan(NAME))
            names << "slot:#{string}" if slots.include?(string)
          end
          pending.concat(callees(method))
        end
        names
      end

      def tabled = @tabled ||= Component.all.select { it.marks.any? }.to_h { [ it.name.demodulize, it ] }

      def slots = @slots ||= Component.all.flat_map { it.surface.fetch(:slots) }.to_set

      # What a method calls: a method of its own class, else of its file, else a kit helper; and
      # every method of a builder class it names (Parts::Card).
      def callees(method)
        called = method.calls.flat_map do |name|
          named = by_name.fetch(name, [])
          own = named.select { it.file == method.file && it.owner == method.owner }
          own = named.select { it.file == method.file } if own.empty?
          own = methods_named(name) if own.empty? && name.start_with?("lc_")
          own
        end
        called + method.constants.flat_map { |constant| by_owner.fetch(constant, []) }
      end

      def methods_named(name) = by_name.fetch(name, []).reject { it.file == FORM_BUILDER }

      def by_name = @by_name ||= methods.group_by(&:name)

      def by_owner = @by_owner ||= methods.reject { it.file == FORM_BUILDER }.group_by(&:owner)

      def methods
        @methods ||= SOURCES.flat_map { |file| Collector.new(file).tap { Prism.parse_file(file).value.accept(it) }.methods }
      end

      class Collector < Prism::Visitor
        attr_reader :methods

        def initialize(file)
          @file = file
          @owners = []
          @methods = []
        end

        def visit_class_node(node)
          @owners.push(node.constant_path.slice.split("::").last)
          super
          @owners.pop
        end

        def visit_def_node(node)
          body = Body.new
          node.body&.accept(body)
          @methods << Definition.new(file: @file, owner: @owners.last, name: node.name.to_s, strings: body.strings, calls: body.calls.uniq, constants: body.constants.uniq)
        end
      end

      class Body < Prism::Visitor
        attr_reader :strings, :calls, :constants

        def initialize
          @strings = []
          @calls = []
          @constants = []
        end

        def visit_string_node(node)
          @strings << node.unescaped
          super
        end

        # send(:lc_button_root) calls lc_button_root.
        def visit_call_node(node)
          @calls << node.name.to_s
          sent = node.arguments&.arguments&.first if %i[send public_send __send__].include?(node.name)
          @calls << sent.unescaped if sent.is_a?(Prism::SymbolNode)
          super
        end

        def visit_constant_read_node(node)
          @constants << node.name.to_s
          super
        end

        def visit_constant_path_node(node)
          @constants << node.name.to_s
          super
        end
      end
  end
end
