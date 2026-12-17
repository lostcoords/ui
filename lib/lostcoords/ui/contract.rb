require "json"

module Lostcoords::Ui
  # What an app may hook into from its own markup, CSS and JavaScript: the kit's classes and
  # utilities, part slots, --lc-* variables, data-lc-* attributes, controllers and events, the fixed
  # ids of the dialogs it renders once (data-lc-dialog-open="lc-hotkeys"), the controller actions an
  # element of the app's may call (data-action="lc-snap-sheet#settle"), and the
  # JavaScript modules it may import. It is the surface every component declares
  # (Lostcoords::Ui::Component), which a test holds to the names the source uses, and the docs
  # publish it at /contract.json. An app checks itself against it with assert_lc_contract
  # (lostcoords/ui/test/contract_assertions).
  module Contract
    extend self

    # The modules an app may import and the names each exports for it: what the docs and the README
    # tell apps to use, and what the apps import today. A test holds each name to its module's
    # exports. Every other module and export is the kit's own, and may change in any release.
    JAVASCRIPT = {
      # The TypeScript entry: SAFE is the registered symbol Symbol.for("lostcoords.html"), whose value on an object is
      # HTML to write as it is. A JSX runtime that honours it takes the kit's output, and the kit takes its own.
      "@lostcoords/ui/jsx" => %w[SAFE connectHost connectLocale lcMenuTriggerAttributes lcPopoverTriggerAttributes],
      "lostcoords/ui" => %w[started],
      "lostcoords/ui/helpers/announce" => %w[announce],
      "lostcoords/ui/helpers/catalog_picker" => %w[CatalogPicker],
      "lostcoords/ui/helpers/collapsible" => %w[delegateCollapsibles],
      "lostcoords/ui/helpers/confirm" => %w[ask confirm],
      "lostcoords/ui/helpers/controller" => %w[LcController],
      "lostcoords/ui/helpers/copy" => %w[delegateCopy],
      "lostcoords/ui/helpers/dialog" => %w[anchorDialog closeDialog openDialog registerDialog showDialog],
      "lostcoords/ui/helpers/disabled" => %w[guardDisabled],
      "lostcoords/ui/helpers/dismiss_stack" => %w[registerDismissable],
      "lostcoords/ui/helpers/drag" => %w[nearest pace project rubberBand sheetDuration trackDrag],
      "lostcoords/ui/helpers/floating_panel" => %w[FloatingPanel],
      "lostcoords/ui/helpers/focus" => %w[currentOpener returnFocus settleFocus],
      "lostcoords/ui/helpers/host" => %w[host],
      "lostcoords/ui/helpers/in_view" => %w[delegateInView],
      "lostcoords/ui/helpers/keyboard" => %w[keyboardInset watchKeyboard],
      "lostcoords/ui/helpers/modal_frame" => %w[showAddress],
      "lostcoords/ui/helpers/panels" => %w[delegatePanels panelFor],
      "lostcoords/ui/helpers/place" => %w[place],
      "lostcoords/ui/helpers/remote_dialog" => %w[invalidateRemoteDialog prepareRemoteDialog],
      "lostcoords/ui/helpers/requests" => %w[delegateRequests reportRequestFailure showRevertedToast],
      "lostcoords/ui/helpers/root_language" => %w[guardRootLanguage],
      "lostcoords/ui/helpers/snap_sheet" => %w[isDrawnAsSheet restingHeight settleSheet],
      "lostcoords/ui/helpers/theme" => %w[resolveTheme setTheme themeChoice],
      "lostcoords/ui/helpers/tooltip" => %w[delegateTooltips],
      "lostcoords/ui/helpers/top_layer" => %w[hidePopover showPopover],
      "lostcoords/ui/helpers/viewport" => %w[isSheetViewport prefersReducedMotion]
    }.transform_values(&:freeze).freeze

    # The methods every controller and view has for the kit's own requests (Validation, Requests). A
    # test holds each to the controllers' methods and the view helpers.
    REQUESTS = %w[lc_infinite_scroll_page? lc_touched_fields lc_validating?].freeze

    # The names of each kind, what each event carries (detail keys, bubbles, cancelable, internal), the JavaScript an app may import, the request methods its controllers
    # have and the browsers the kit supports (BROWSERS).
    def to_h = Component::KINDS.to_h { |kind| [ kind, Component.surface(kind) ] }.merge(javascript: JAVASCRIPT, commands: COMMANDS, requests: REQUESTS, event_details: Component.event_details, browsers: BROWSERS)

    # The commands the npm package installs, which the docs and an app's scripts name. A test holds
    # them to packages/ui/package.json's bin.
    COMMANDS = %w[lc-check].freeze

    # The version numbers that change only in a breaking release: the minor while the major is 0, as
    # a host's `~> 0.21.1` reads it, and the major from 1.0.
    def breaking(version)
      major, minor = Gem::Version.new(version).segments
      major.zero? ? [ 0, minor.to_i ] : [ major ]
    end

    # The first release that may remove a name: 0.22.0 after 0.21.1, 2.0.0 after 1.4.0.
    def next_breaking(version)
      major, minor = breaking(version)
      minor ? "0.#{minor + 1}.0" : "#{major + 1}.0.0"
    end

    def javascript = JAVASCRIPT
    def requests = REQUESTS

    # Every name a contract publishes, by list: to_h, or a release's contract.json as JSON reads it.
    # A module's export is "openDialog from lostcoords/ui/helpers/dialog".
    def names(contract = to_h)
      contract = contract.transform_keys(&:to_s)
      exports = contract.fetch("javascript", {}).flat_map { |path, names| names.map { |name| "#{name} from #{path}" } }
      Component::KINDS.to_h { |kind| [ kind.to_s, contract.fetch(kind.to_s, []) ] }.merge("javascript" => exports, "requests" => contract.fetch("requests", []))
    end

    def to_json(*) = JSON.pretty_generate(to_h) + "\n"

    Component::KINDS.each { |kind| define_method(kind) { Component.surface(kind) } }

    # Whether a --lc-* name is one the contract lists, by itself or in a family.
    def variable?(name)
      variables.any? { |known| known.end_with?("-*") ? name.start_with?(known.delete_suffix("*")) : known == name }
    end

    # The files of an app that unpublished reads.
    APP_SOURCES = "app/**/*.{erb,rb,css,js,haml,slim}"

    # [path, line, name] for each kit name an app's source uses that the contract doesn't list: lc-*
    # classes, --lc-* variables, data-lc-* attributes and lc-…: events, and every private --_lc-*
    # variable. allow: names the app's own that share the prefix. assert_lc_contract and
    # assert_lc_views read it.
    def unpublished(root:, allow: [])
      root = root.to_s
      known = to_h.values_at(:classes, :utilities, :variants, :controllers, :variables, :attributes, :events, :ids, :commands).flatten.to_set + allow
      Dir[File.join(root, APP_SOURCES)].reject { |path| path.include?("/assets/builds/") }.sort.flat_map do |path|
        # In a stylesheet a colon starts a pseudo-class; elsewhere it may name an event.
        event = path.end_with?(".css") ? "" : "(?::[a-z]+(?:-[a-z]+)*)?"
        code_lines(path).each_with_index.flat_map do |line, index|
          line.scan(/(?<![\w-])(--_?lc-[a-z][\w-]*\w(?:-\*)?|data-lc-[a-z][\w-]*\w|lc-[a-z][\w-]*\w#{event})/).flatten.filter_map do |name|
            base, action = name.split(":")
            # "lc-menu:choose" is an event; "lc-enabled:hover" a variant; "lc-dialog:open" both known.
            next if known.include?(name) || (action && variants.include?(base))
            next if name.start_with?("--lc-") && variable?(name)
            next if name.start_with?("data-lc-") && wiring?(name)

            [ path.delete_prefix("#{root}/"), index + 1, name ]
          end
        end
      end
    end

    # Words a sentence has and a list of class names doesn't, and the commands a guide shows.
    PROSE_WORDS = %w[the a an and or to of in is are for with run use uses your you bunx bun npx npm bin/rails rails bundle].to_set.freeze
    MARKUP = %r{(<%.*?%>|<(script|style)\b.*?</\2>|<[a-zA-Z/!][^>]*>)|([^<]+)}m

    # A source's lines with what is prose blanked, so the names the kit's classes, variables and events share
    # with a sentence ("bunx lc-check reads the views") aren't taken for uses: the text between an ERB
    # template's tags, comment lines, and a quoted string that reads as a sentence or a command.
    def code_lines(path)
      source = File.read(path)
      kind = File.extname(path)
      source = source.gsub(MARKUP) { Regexp.last_match(1) || Regexp.last_match(3).gsub(/[^\n]/, " ") } if kind == ".erb"
      comment = kind == ".css" ? %r{\A\s*(?:/\*|\*)} : %r{\A\s*(?://|/?\*|#|<%#)}
      source.lines.map do |line|
        next "\n" if line.match?(comment) && kind != ".erb"

        kind == ".css" ? line : line.gsub(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/) { |string| prose?(string) ? " " * string.size : string }
      end
    end

    def prose?(string)
      words = string[1...-1].split
      words.size > 1 && !string.include?("<%") && words.any? { |word| PROSE_WORDS.include?(word.downcase) || word.match?(/\A[A-Za-z]+[.,;:!?]\z/) }
    end

    # Whether a data-lc-* attribute is Stimulus wiring for one of the kit's controllers.
    def wiring?(attribute)
      controllers.any? { |identifier| attribute.match?(/\Adata-#{identifier}-(?:target|outlet|[\w-]+-(?:value|class|param))\z/) }
    end
  end
end
