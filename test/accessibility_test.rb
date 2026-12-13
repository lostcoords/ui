require "test_helper"

# Each interactive component declares how a keyboard works it and what it tells a screen reader
# (key, aria and pattern on its module), which its docs page prints as tables and api.json
# publishes. These keep the declarations honest: every interactive component has them, and every
# key in them is one its browser spec or an interaction of its cases presses.
module Lostcoords::Ui
  class AccessibilityTest < ActiveSupport::TestCase
    # Interactive components with no table, each with the reason.
    UNDECLARED = {
      "Foundations" => "its lc-selection controller serves lc_toggle_group, whose table documents it",
      "InView" => "lc_reveal marks content as it scrolls into view: nothing to operate and nothing for a screen reader",
      "ViewTransition" => "a meta tag and names for Turbo's view transitions: nothing to operate and nothing for a screen reader"
    }.freeze

    # Keys a table documents that the component's own spec doesn't press, each with where it is
    # exercised or why it can't be.
    UNPRESSED = {}.freeze

    # The modules `import "lostcoords/ui"` starts at once, outside helpers/features.js, by the name
    # their markup carries.
    CORE = %w[lc-copy].freeze

    # A component's own spec is named for its module, or for the docs page that shows it.
    SPECS = { "HotkeysDialog" => %w[hotkeys], "FormSteps" => %w[stepper], "Theme" => %w[theme_switcher], "ToggleGroup" => %w[toggle_group],
      "ConfirmDialog" => %w[dialog], "EmojiPicker" => %w[emoji_picker], "AvatarUpload" => %w[avatar_upload] }.freeze

    # A key a spec presses: in a press() call, or a string that is only a key's name, which a spec
    # hands to its own helper or loops over ("End", "Shift+ArrowLeft"). A letter counts only pressed.
    PRESS = /\.(?:press|down)\(\s*(["'`])(.+?)\1/
    KEY_NAME = /(["'`])((?:(?:Shift|Alt|Control|Meta)\+)*(?:Arrow(?:Up|Down|Left|Right)|Home|End|Enter|Escape|Tab|Space|Backspace|Delete|Page(?:Up|Down)))\1/

    test "every interactive component has a keyboard and ARIA table, or a reason it has none" do
      missing = interactive.reject { |component| component.accessibility || UNDECLARED.key?(component.name.demodulize) }
      assert_empty missing.map(&:name), "Interactive components without key or aria declarations; declare them or list them in UNDECLARED with a reason"

      stale = UNDECLARED.keys - interactive.map { it.name.demodulize }
      assert_empty stale, "UNDECLARED lists components that are no longer interactive"
      declared = interactive.select { UNDECLARED.key?(it.name.demodulize) && it.accessibility }
      assert_empty declared.map(&:name), "UNDECLARED lists components that now declare their tables"
    end

    test "every key a table documents is one its component's browser spec presses" do
      unpressed = Component.all.select { it.keyboard.any? }.flat_map do |component|
        name = component.name.demodulize
        pressed = specs(component).flat_map { |path| path.read.then { it.scan(PRESS) + it.scan(KEY_NAME) }.map(&:last) }.map { normalize(it) }.to_set
        pressed.merge(Cases.names.include?(name.underscore) ? Cases.keys_pressed(name.underscore).map { normalize(it) } : [])
        component.keyboard.flat_map(&:keys).filter_map do |key|
          next if UNPRESSED.dig(name, key.to_s)

          found = key.to_s == "letter" ? pressed.any? { it.match?(/\A[a-z]\z/i) } : pressed.include?(normalize(key))
          "#{name}: #{key} (#{specs(component).map { it.basename.to_s }.join(' or ').presence || 'no spec'}, or an interaction of spec/cases/#{name.underscore}.yml)" unless found
        end
      end
      assert_empty unpressed, "Keys a table documents that the component's browser spec never presses; press each there, or list it in UNPRESSED with where it is tested"
      UNPRESSED.each do |name, keys|
        component = Component.all.find { it.name.demodulize == name }
        keys.each_key { |key| assert_includes component.keyboard.flat_map(&:keys).map(&:to_s), key, "UNPRESSED lists #{name}'s #{key}, which its table no longer documents" }
      end
    end

    test "a declaration names its keys as a browser does and links an APG pattern" do
      Component.all.each do |component|
        component.keyboard.each do |row|
          row.keys.each { |key| assert key.to_s == "letter" || key.match?(/\A(?:(?:Shift|Alt|Control|Meta)\+)*(?:[A-Z][a-zA-Z]+|.)\z/), "#{component.name}: #{key.inspect} is not a key name" }
          assert row.action.present?, "#{component.name}: #{row.keys.join(', ')} says nothing"
        end
        component.aria.each do |row|
          assert_match(/\A(?:role=[a-z]+|aria-[a-z]+|<[a-z]+>|[a-z]+)\z/, row.name, "#{component.name}: #{row.name} is no role, aria-* attribute or element")
          assert row.doc.present?, "#{component.name}: #{row.name} says nothing"
        end
        assert_match %r{\Ahttps://www\.w3\.org/WAI/ARIA/apg/patterns/[a-z-]+/\z}, component.pattern.url if component.pattern
      end
    end

    private
      # Components a controller or a document-level helper of the kit drives.
      def interactive
        names = Features.all.flat_map { |feature| feature.alternatives.values } + CORE
        Component.all.select do |component|
          surface = component.surface
          surface[:controllers].any? || (names & (surface[:classes] + surface[:attributes])).any?
        end
      end

      def specs(component)
        name = component.name.demodulize
        owners = component.helpers.filter_map { Showcase.owner(it)&.id&.to_s }
        [ *SPECS[name], name.underscore, *owners ].uniq.map { Engine.root.join("test/browser/#{it}.spec.js") }.select(&:file?)
      end

      def normalize(key) = key.to_s == " " ? "Space" : key.to_s
  end
end
