require "concurrent/map"
require "strscan"
require "uri"

module Lostcoords::Ui
  # The modules a set of importmap names loads, read from their sources, so a page can ask for all of
  # them at once rather than learn of each import one round trip after the module that names it.
  #
  #   graph = ModuleGraph.new("application" => "/assets/application-1a2b.js") { |url| ModuleGraph.imports(source_at(url)) }
  #   graph.walk(%w[application])   # => the URLs of application and of everything it imports, however deep
  #
  # A bare specifier resolves through the importmap's names, a relative or absolute one against the
  # URL of the module that names it, as the browser resolves them. A name the importmap lacks is left
  # out: the browser can't load it either.
  class ModuleGraph
    Imports = Data.define(:static, :dynamic) do
      def self.none = new(static: [], dynamic: [])
    end

    URL_LIKE = %r{\A(?:\.{0,2}/|https?://)}
    PLACEHOLDER_HOST = "lostcoords-ui.invalid"
    PLACEHOLDER = "https://#{PLACEHOLDER_HOST}/".freeze
    ASSET_IMPORTS = Concurrent::Map.new

    # urls: the importmap's names to their URLs. The block returns a module's Imports by its URL, or
    # nil when it can't read the source (a module on another host).
    def initialize(urls, &imports)
      @urls = urls
      @imports = imports
    end

    # The URLs the names load, each name's own first, then breadth first: their static imports and,
    # when dynamic, what they load with import("…") too. urls: starts from modules by their URL as
    # well, after the names': ones an app's own loader imports without a name in the importmap.
    def walk(names, dynamic: false, urls: [])
      found = {}
      pending = names.filter_map { |name| @urls[name] } + urls
      while (url = pending.shift)
        next if found.key?(url)

        found[url] = true
        imports = @imports.call(url) or next
        specifiers = dynamic ? imports.static + imports.dynamic : imports.static
        pending.concat(specifiers.filter_map { |specifier| resolve(specifier, url) })
      end
      found.keys
    end

    # The Imports of the asset at url, from the app's Propshaft load path, by the asset's digested
    # path, so an edited module is read again. Nil for a module on another host or outside it.
    def self.asset_imports(url)
      prefix = "#{Rails.application.config.assets.prefix}/"
      path = URI(url).path.to_s
      assets = Rails.application.assets
      return unless path.start_with?(prefix) && assets.respond_to?(:load_path)

      asset = assets.load_path.find(Propshaft::Asset.extract_path_and_digest(path.delete_prefix(prefix)).first) or return
      ASSET_IMPORTS.compute_if_absent(asset.digested_path.to_s) { imports(asset.content(encoding: "UTF-8").scrub) }
    rescue URI::Error
      nil
    end

    # The URL the browser fetches for a specifier a module at url names, or nil.
    def resolve(specifier, url)
      return @urls[specifier] unless specifier.match?(URL_LIKE)

      resolved = URI.join(PLACEHOLDER, url, specifier)
      resolved.host == PLACEHOLDER_HOST ? resolved.request_uri : resolved.to_s
    rescue URI::Error
      nil
    end

    # What a module's source imports: import … from "x", import "x" and export … from "x" are
    # static, import("x") is dynamic. Comments, strings, template literals and regular expressions
    # are skipped, so "import" written in one is no import; import.meta and a property named import
    # are none either. An import() of anything but a string literal can't be followed.
    def self.imports(source)
      source = source.to_s
      return Imports.none unless source.include?("import") || source.include?("export")

      tokens = Lexer.new(source).tokens
      static = []
      dynamic = []
      tokens.each_with_index do |token, index|
        next unless token == [ :name, "import" ] || token == [ :name, "export" ]
        next if index.positive? && tokens[index - 1] == [ :punct, "." ]

        following = tokens[index + 1]
        if token.last == "import" && following&.first == :string
          static << following.last
        elsif token.last == "import" && following == [ :punct, "(" ]
          argument, closing = tokens[index + 2, 2]
          dynamic << argument.last if argument&.first == :string && [ [ :punct, ")" ], [ :punct, "," ] ].include?(closing)
        elsif (specifier = from_clause(tokens, index + 1, export: token.last == "export"))
          static << specifier
        end
      end
      Imports.new(static: static.uniq, dynamic: dynamic.uniq)
    end

    # The specifier after `from` when the tokens from start are an import or export clause:
    # names, `{ a as b, "c" as d }`, `* as ns`, then from "x".
    CLAUSE = [ [ :punct, "{" ], [ :punct, "}" ], [ :punct, "," ], [ :punct, "*" ] ].freeze
    FROM = [ :name, "from" ].freeze

    def self.from_clause(tokens, start, export:)
      return unless export ? [ [ :punct, "{" ], [ :punct, "*" ] ].include?(tokens[start]) : (tokens[start]&.first == :name || CLAUSE.include?(tokens[start]))

      (start...tokens.size - 1).each do |index|
        token, following = tokens[index], tokens[index + 1]
        return following.last if token == FROM && following.first == :string
        return if token == [ :punct, "}" ] && following != FROM
        return unless token.first == :name || token.first == :string || CLAUSE.include?(token)
      end
      nil
    end
    private_class_method :from_clause

    # Splits JavaScript into names, string literals and punctuation, and drops what can't hold an
    # import: whitespace, comments, regular expressions and template literals (the code in a
    # template's ${…} is read). A run of code with no quote, backtick, slash, brace or import or
    # export word in it can't change what follows, so it is one token, its last word or character
    # (which says whether a / after it divides): a megabyte of minified library reads in under half
    # a second rather than four. From an import or an export to its string, every token is kept.
    class Lexer
      # A / after one of these starts a regular expression; after anything else it divides.
      REGEX_AFTER_NAMES = %w[return typeof instanceof in of new delete void throw case do else yield await].freeze
      DIVIDES_AFTER = [ ")", "]", "}" ].freeze
      WORD = /[\p{L}\p{N}\p{Mn}\p{Mc}\p{Pc}_$]/
      RUN = /(?:[^"'`\/{}ie]|(?<!#{WORD})i(?!mport)|(?<!#{WORD})e(?!xport)|(?<=#{WORD})[ie])+/
      NOT_WORD = /[^\p{L}\p{N}\p{Mn}\p{Mc}\p{Pc}_$]/
      NAME = /[\p{L}\p{Nl}_$][\p{L}\p{Nl}\p{Mn}\p{Mc}\p{Nd}\p{Pc}_$]*/
      STRING = /(["'])((?:\\.|(?!\1)[^\\\n])*)\1/m
      COMMENT = %r{//[^\n]*|/\*.*?(?:\*/|\z)}m
      REGEX = %r{/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n\[])+/[a-z]*}
      TEMPLATE_TEXT = /(?:\\.|\$(?!\{)|[^`\\$])*/m

      attr_reader :tokens

      def initialize(source)
        @scanner = StringScanner.new(source)
        @tokens = []
        @braces = []
        @statement = nil
        read
      end

      private
        def read
          until @scanner.eos?
            if !@statement && (run = @scanner.scan(RUN))
              last_of(run)
            elsif @scanner.skip(/\s+/) || @scanner.skip(COMMENT)
            elsif @scanner.scan(STRING)
              emit :string, @scanner[2]
            elsif @scanner.skip(/`/)
              template
            elsif @scanner.skip(/\{/)
              @braces << :code
              emit :punct, "{"
            elsif @scanner.skip(/\}/)
              @braces.pop == :template ? template : emit(:punct, "}")
            elsif regex_allowed? && @scanner.skip(REGEX)
            elsif @scanner.skip(/\d[\w.]*/)
              emit :number
            elsif (name = @scanner.scan(NAME))
              emit :name, name
            else
              emit :punct, @scanner.getch
            end
          end
        end

        # An import or export is read token by token up to its string (or a ;) and the token after
        # it, the ) that makes import("x") a string's import.
        def emit(kind, text = nil)
          @tokens << [ kind, text ]
          @statement =
            if kind == :name && (text == "import" || text == "export") then :open
            elsif @statement == :open && (kind == :string || text == ";") then :closing
            elsif @statement == :open then :open
            end
        end

        # A run's last word, number or character.
        def last_of(run)
          code = run.rstrip
          return if code.empty?

          word = code[((code.rindex(NOT_WORD) || -1) + 1)..]
          if word.empty? then emit(:punct, code[-1]) elsif word.match?(/\A\d/) then emit(:number) else emit(:name, word) end
        end

        # The rest of a template literal, up to its end or its next ${, whose code is read as code.
        def template
          @scanner.skip(TEMPLATE_TEXT)
          if @scanner.skip(/\$\{/)
            @braces << :template
            emit :punct, "${"
          else
            @scanner.skip(/`/)
            emit :template
          end
        end

        def regex_allowed?
          kind, text = @tokens.last
          case kind
          when nil then true
          when :name then REGEX_AFTER_NAMES.include?(text)
          when :punct then !DIVIDES_AFTER.include?(text)
          else false
          end
        end
    end
  end
end
