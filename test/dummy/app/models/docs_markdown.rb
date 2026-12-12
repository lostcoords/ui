# The Markdown the gem ships in doc/, and llms.txt and llms-full.txt, from the same sources as
# the site: each guide is its rendered page, and each component page its declarations
# (DocsReference, which api.json publishes) and its own examples, each example once.
#
#   bin/rails docs:markdown    writes doc/ (test/docs/markdown_test.rb fails while it is stale)
module DocsMarkdown
  ROOT = Rails.root.join("../../doc")
  # A component file holds at most this many examples, and stops adding them past BUDGET bytes.
  EXAMPLES = 3
  BUDGET = 2_400

  # { "guides/forms.md" => "# Forms…", "components/button.md" => … }
  def self.files
    reference = DocsReference.components.index_by { it[:name] }
    guides = DocsGuides::ALL.to_h { [ "guides/#{it.slug}.md", guide(it) ] }
    components = Showcase.sections.to_h { [ "components/#{it.id}.md", component(it, reference) ] }
    guides.merge(components)
  end

  def self.write(root = ROOT)
    FileUtils.rm_rf(Dir[File.join(root, "{guides,components}")])
    files.each do |path, body|
      FileUtils.mkdir_p(File.dirname(File.join(root, path)))
      File.write(File.join(root, path), body)
    end
  end

  # The files under root that differ from what write would put there, or are missing or extra.
  def self.stale(root = ROOT)
    expected = files
    present = Dir[File.join(root, "{guides,components}/*.md")].map { it.delete_prefix("#{root}/") }
    (expected.keys | present).sort.reject { |path| File.file?(File.join(root, path)) && File.read(File.join(root, path)) == expected[path] }
  end

  def self.url(path) = "#{Kiln.config.url}#{path}"

  def self.guide(guide)
    Html.new(Kiln.render(guide.path), base: Kiln.config.url).markdown + "\n" \
      "Online: #{url(guide.path)}\n"
  end

  # What a component page says, compact: its helpers' signatures and options, their parts,
  # events, keys and ARIA, then up to EXAMPLES of its own examples.
  def self.component(section, reference = DocsReference.components.index_by { it[:name] })
    lines = [ "# #{section.title}", "", Showcase.description(section.id), "", "Online: #{url("/components/#{section.id}")}", "" ]
    shown = {}
    section.components.each do |name|
      entry = reference.fetch(name)
      declared = Lostcoords::Ui::Component.for(name)
      lines += [ "## #{name}", "", "```ruby", entry[:signature], "```", "" ]
      lines += options(entry[:options], shown)
      if entry[:parts]
        lines += [ "Parts:", "" ]
        entry[:parts].each { |part| lines << "- `#{part[:signature]}`#{part[:options].present? ? ": #{part[:options].map { option(it) }.join("; ")}" : ""}" }
        lines << ""
      end
      events = declared&.surface&.fetch(:events).to_a
      lines += [ "Events: #{events.map { "`#{it}`" }.join(", ")}", "" ] if events.any? && declared.helpers.first == name
    end
    lines += accessibility(section)
    lines += examples(section, lines.join("\n").bytesize)
    lines.join("\n").gsub(/\n{3,}/, "\n\n").strip + "\n"
  end

  # One line per option, and the options an earlier helper of the page already described by name.
  def self.options(options, shown)
    return [] if options.blank?

    again, fresh = options.partition { shown[it[:name]] == it[:doc] }
    fresh.each { shown[it[:name]] = it[:doc] }
    lines = fresh.map { "- #{option(it)}" }
    lines << "- As above: #{again.map { "`#{it[:name]}:`" }.join(", ")}" if again.any?
    lines + [ "" ]
  end

  def self.option(option)
    values = option[:values]&.map { value(it) }&.join(", ")
    only = option[:only].presence && "only #{option[:only].map { "`#{it}`" }.join(", ")}"
    detail = [ values, only ].compact.join("; ")
    "`#{option[:name]}:`#{" (#{detail})" if detail.present?} #{option[:doc]}".rstrip
  end

  # A declared value as Ruby writes it: :sm, true, %i[medium large], HTML.
  def self.value(value)
    case value
    when Array then "%i[#{value.join(" ")}]"
    when Hash then "HTML"
    when "true", "false", true, false, nil then value.to_s
    when /\A[a-z_][a-z0-9_]*\z/ then ":#{value}"
    else value.inspect
    end
  end

  def self.accessibility(section)
    section.components.filter_map { Lostcoords::Ui::Component.for(it) }.uniq.filter_map(&:accessibility).flat_map do |accessibility|
      lines = []
      lines << "Pattern: [#{accessibility[:pattern][:title]}](#{accessibility[:pattern][:url]})" if accessibility[:pattern]
      lines += accessibility[:keyboard].map { "- #{it[:keys].map { |key| "`#{key}`" }.join(" ")}: #{it[:action]}" }
      lines += accessibility[:aria].map { "- `#{it[:name]}`: #{it[:doc]}" }
      lines.any? ? [ "## Keyboard and ARIA", "", *lines, "" ] : []
    end
  end

  # The section's own examples, shortest first after the first, within BUDGET bytes. A specimen
  # belongs to one section, so each example is in one file.
  def self.examples(section, size)
    first, *rest = section.examples
    chosen = [ first ]
    rest.sort_by { it.source.bytesize }.each do |example|
      break if chosen.size == EXAMPLES || size + chosen.sum { it.source.bytesize } + example.source.bytesize > BUDGET

      chosen << example
    end
    [ "## Examples", "", *chosen.flat_map { [ "#{it.title}:", "", "```erb", it.source.gsub("EXAMPLE_ID", "my-#{section.id}"), "```", "" ] } ]
  end

  # llms.txt: what the kit is, its rules in short, and one line per guide and component page,
  # each linking its Markdown (relative to llms.txt, so doc/forms.md is ui.lostcoords.com/doc/…).
  def self.index
    lines = [ "# lostcoords-ui", "", "> #{summary}", "" ]
    lines += [ "## Rules", "", *RULES.map { "- #{it}" }, "" ]
    lines += [ "## Guides", "", *DocsGuides::ALL.map { "- [#{it.title}](doc/guides/#{it.slug}.md): #{it.summary}" }, "" ]
    lines += [ "## Components", "", "Each page and its helpers (lc_<page> alone when unnamed); online at #{url("/components/")}<page>.", "",
      *Showcase.sections.map { "- [#{it.title}](doc/components/#{it.id}.md)#{": #{it.components.join(", ")}" unless it.components == [ :"lc_#{it.id}" ]}" }, "" ]
    lines += [ "## More", "", "- [Everything above in one file](llms-full.txt)", "- [Blocks](blocks): compositions to copy and adapt, not importable components",
      "- [api.json](api.json): each helper's options, parts and examples", "- [contract.json](contract.json): every name an app may use",
      "- The installed gem holds the same Markdown for its version: `$(bundle info --path lostcoords-ui)/doc/`", "" ]
    lines.join("\n")
  end
  private_class_method :options, :option, :value, :accessibility, :examples

  # llms-full.txt: the index's summary, then every guide and component file.
  def self.full
    [ "# lostcoords-ui", "", "> #{summary}", "", *files.values ].join("\n")
  end

  def self.summary
    "Rails view helpers (lc_*) that render semantic HTML, ARIA and their own Stimulus wiring, styled by one Tailwind CSS v4 " \
      "stylesheet in a cascade layer below your utilities. Ruby 4.0, Rails 8.1, Turbo, importmap; built for #{Lostcoords::Ui.browser_floor} " \
      "and later. Read the installed version's docs before using an option you haven't seen: a keyword no option takes raises, naming the option to use."
  end

  RULES = [
    "Helper first: write a kit class (`lc-*`) by hand only on an element no helper renders.",
    "Options give the look (`variant:`, `tone:`, `size:`, a state by its ARIA name); `class:` only places it (width, margin, flex or grid).",
    "Use only the names the installed version's contract publishes; `--_lc-*` is private.",
    "The kit wires its own behaviour: no `data-controller=\"lc-…\"` by hand; a dialog opens with `data-lc-dialog-open=\"<id>\"` or `openDialog`.",
    "Restyle through `--lc-*` variables, never properties on `.lc-*` or `data-slot` selectors.",
    "Hide a kit control with the `hidden` attribute, not the class.",
    "Use the kit's behaviour for share, clipboard, theme, toasts, dialogs, autosubmit, in-view and polling.",
    "Update at once what the server almost never refuses and the person can undo; wait for anything the server checks.",
    "Keep the general web rules (labels, alt, dimensions, no zoom lock) and fast pages; `assert_lc_views` checks both."
  ].freeze

  # Rendered HTML to Markdown: headings, paragraphs, lists, tables and code blocks. Navigation,
  # buttons, live demos and what screen readers skip are left out.
  class Html
    SKIPPED = "nav, button, script, template, svg, [aria-hidden=true], [data-example-preview], [data-docs-demo], .sr-only, [hidden]".freeze

    def initialize(html, base:)
      @root = Nokogiri::HTML5(html).at_css("main")
      @base = base
    end

    def markdown
      @root.css(SKIPPED).each(&:remove)
      # What comes before the page's heading is its chrome.
      heading = @root.at_css("h1")
      heading&.ancestors&.take_while { it != @root }&.each { |ancestor| ancestor.xpath("preceding-sibling::*").each(&:remove) }
      heading&.xpath("preceding-sibling::*")&.each(&:remove)
      blocks(@root).join("\n\n").gsub(/\n{3,}/, "\n\n").strip + "\n"
    end

    private
      def blocks(node)
        node.children.flat_map do |child|
          next [] unless child.element?

          case child.name
          when /\Ah([1-6])\z/ then [ "#{"#" * $1.to_i} #{inline(child)}" ]
          when "p", "dt", "dd", "figcaption" then [ inline(child) ].reject(&:empty?)
          when "pre" then [ code(child) ]
          when "ul", "ol" then [ list(child) ]
          when "dl" then [ terms(child) ]
          when "table" then [ table(child) ]
          when "blockquote" then [ inline(child).then { "> #{it}" } ]
          else child.css("p, pre, ul, ol, table, h1, h2, h3, h4, h5, h6").any? ? blocks(child) : [ inline(child) ].reject(&:empty?)
          end
        end
      end

      def code(pre)
        language = pre.at_css("code")&.[]("data-language")
        "```#{language}\n#{pre.text.chomp}\n```"
      end

      def list(node)
        node.css("> li").each_with_index.map { |item, index| "#{node.name == "ol" ? "#{index + 1}." : "-"} #{inline(item)}" }.join("\n")
      end

      # A description list as a list of "**term**: description".
      def terms(node)
        node.css("dt").map { |term| "- **#{inline(term)}**: #{inline(term.next_element)}" }.join("\n")
      end

      # Columns left empty in every row (filled in by a script on the page) are dropped.
      def table(node)
        rows = node.css("tr").map { |row| row.css("th, td").map { inline(it).gsub("|", "\\|") } }
        rows.reject!(&:empty?)
        return "" if rows.empty?

        empty = (0...rows.first.size).select { |index| rows.drop(1).all? { it[index].to_s.empty? || it.size == 1 } }
        rows = rows.map { |row| row.size == 1 ? row : row.reject.with_index { |_, index| empty.include?(index) } }

        width = rows.map(&:size).max
        rows = rows.map { it + [ "" ] * (width - it.size) }
        [ rows.first, Array.new(width, "---"), *rows.drop(1) ].map { "| #{it.join(" | ")} |" }.join("\n")
      end

      def inline(node)
        node.children.map do |child|
          if child.text? then child.text.gsub(/\s+/, " ")
          elsif !child.element? then ""
          else
            text = inline(child)
            case child.name
            when "code", "kbd" then text.strip.empty? ? "" : "`#{child.text.squish}`"
            when "a" then link(child, text)
            when "strong", "b" then "**#{text.strip}**"
            when "em", "i" then "_#{text.strip}_"
            when "br" then "\n"
            else text
            end
          end
        end.join.gsub(/ +/, " ").strip
      end

      def link(node, text)
        href = node["href"].to_s
        return text if href.empty? || href.start_with?("#") || text.strip.empty?

        href = "#{@base}#{href.delete_suffix(".html")}" if href.start_with?("/")
        "[#{text.strip}](#{href})"
      end
  end
end
