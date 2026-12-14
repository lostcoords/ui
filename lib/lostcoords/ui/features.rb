require "json"
require "nokogiri"

module Lostcoords::Ui
  # The document-level helpers `import "lostcoords/ui"` loads only once a page has their markup,
  # read from the list the browser reads (helpers/features.js), so lc_controller_preload_tags can
  # preload the ones a rendered page needs and the two lists can't drift.
  #
  #   Features.modules(html)   # => ["lostcoords/ui/helpers/tooltip", …] for the features html has
  #
  # A selector names one element by a class, an attribute or an id. That name is looked for in the
  # HTML, and the start tag it sits in is matched against the selector on its own: parsing a whole
  # page would cost a request tens of milliseconds, and a name in the page's text (a code example)
  # sits in no matching tag.
  module Features
    SOURCE = Engine.root.join("packages/ui/js/helpers/features.js")
    HOST = Engine.root.join("packages/ui/js/helpers/hosts/turbo.js")
    HALVES = /^export const HALVES = (\[.*?\])$/
    LIST = /^export const FEATURES = (\[.*?^\])$/m
    NAME = /[.#\[]([\w-]+)/
    START_TAG = /\G<[a-zA-Z][^\s\/>]*(?:\s+[^\s"'=<>`\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*\s*\/?>/

    # alternatives: each element selector of the list, with the name that must appear in its tag.
    Feature = Data.define(:selector, :module_name, :start, :alternatives) do
      def in?(html) = alternatives.any? { |compound, name| Features.tagged?(html, compound, name) }
    end

    extend self

    def all
      @all ||= parse(File.read(SOURCE))
    end

    def parse(source)
      list = source[LIST, 1] or raise ArgumentError, "#{SOURCE} has no `export const FEATURES = [` list"
      JSON.parse(list).map do |entry|
        selector = entry.fetch("selector")
        alternatives = selector.split(",").map(&:strip).to_h do |compound|
          name = compound[NAME, 1] or raise ArgumentError, "#{SOURCE}: #{compound.inspect} names no class, attribute or id"
          [ compound, name ]
        end
        Feature.new(selector:, module_name: entry.fetch("module"), start: entry["start"], alternatives:)
      end
    end

    # The modules of helpers/ that have a half in the Turbo host (helpers/hosts/turbo/<name>).
    def halves
      @halves ||= begin
        list = File.read(HOST)[HALVES, 1] or raise ArgumentError, "#{HOST} has no `export const HALVES = [` list"
        JSON.parse(list)
      end
    end

    # The importmap names of the features html has markup for, in the list's order, each followed by
    # the Turbo half it loads with.
    def modules(html)
      html = html.to_s
      all.select { |feature| feature.in?(html) }.flat_map do |feature|
        half = feature.module_name.delete_prefix("lostcoords/ui/helpers/")
        halves.include?(half) ? [ feature.module_name, "lostcoords/ui/helpers/hosts/turbo/#{half}" ] : [ feature.module_name ]
      end
    end

    # Candidates are ASCII. Byte offsets avoid counting every multibyte character before
    # every occurrence. The tag itself keeps its original encoding for the HTML parser.
    def tagged?(html, selector, name)
      # Attributes like data-slot occur on thousands of unrelated elements.
      element_name = selector[/\A[\w-]+/]
      position = 0
      while (found = html.byteindex(name, position))
        position = found + name.bytesize
        start = html.byterindex("<", found) or next
        next if element_name && !html.byteslice(start + 1, element_name.bytesize).casecmp?(element_name)
        next unless html.byteindex(START_TAG, start)
        tag = Regexp.last_match(0)
        next if start + tag.bytesize <= found

        element = Nokogiri::HTML5.fragment(tag).element_children.first
        return true if element&.matches?(selector)
      end
      false
    end
  end
end
