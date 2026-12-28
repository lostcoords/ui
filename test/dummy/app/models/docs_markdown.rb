require "lostcoords/ui/agents"

# The Markdown the gem ships in doc/, and llms.txt, llms-rails.txt and llms-typescript.txt, from the same
# sources as the site: each guide is its rendered page, and each component page its declarations
# (DocsReference, which api.json publishes) and its own examples, each example once.
#
# doc/*.md holds both hosts' code in one file, each labelled "Rails:" or "TypeScript:". A host's llms file
# (HOSTS) holds the shared prose and that host's code only, without the labels.
#
#   bin/spec    writes doc/ (test/generated_test.rb fails while it is stale)
module DocsMarkdown
  # Count the reference against the budget for optional examples. A long reference
  # can crowd out a pattern that needs a working example in both hosts.
  EXAMPLES = 3
  BUDGET = 2_400
  # Complete workflows need the app controller and both renderers together. Keep these
  # separate from the 2,400-byte allowance for short optional examples.
  WORKFLOWS = %i[expense_editor expense_split].freeze
  FEATURED = %i[button_rows page_layouts card_link switch_reminder copy_button_dialog dialog_review nav_list_sidebar image_choices].freeze
  HOSTS = { rails: "Rails", typescript: "TypeScript" }.freeze

  # { "guides/forms.md" => "# Forms…", "components/button.md" => … }
  def self.files
    reference = DocsReference.components.index_by { it[:name] }
    guides = DocsGuides::ALL.to_h { [ "guides/#{it.slug}.md", guide(it) ] }
    components = Showcase.sections.to_h { [ "components/#{it.id}.md", component(it, reference) ] }
    guides.merge(components)
  end

  # "guides/forms.md", "components/button.md", …: the files, without rendering them.
  def self.paths = DocsGuides::ALL.map { "guides/#{it.slug}.md" } + Showcase.sections.map { "components/#{it.id}.md" }

  # One file, rendered alone: the docs app serves each on its own, and rendering all of them per
  # request made the export's build quadratic.
  def self.file(path)
    kind, name = path.delete_suffix(".md").split("/", 2)
    case kind
    when "guides" then DocsGuides::ALL.find { it.slug == name }&.then { guide(it) }
    when "components" then Showcase.sections.find { it.id.to_s == name }&.then { component(it) }
    end
  end

  def self.url(path) = "#{Kiln.config.url}#{path}"

  # host: nil keeps both hosts, labelled; :rails or :typescript keeps one, as plain prose and code.
  def self.guide(guide, host = nil)
    Html.new(Kiln.render(guide.path), base: Kiln.config.url, host:).markdown + "\n" \
      "Online: #{url(guide.path)}\n"
  end

  # What a component page says, compact: its helpers' signatures and options, their parts,
  # events, keys and ARIA, then up to EXAMPLES of its own examples.
  def self.component(section, reference = DocsReference.components.index_by { it[:name] }, host = nil)
    lines = [ "# #{section.title}", "", Showcase.description(section.id), "", "Online: #{url("/components/#{section.id}")}", "" ]
    shown = {}
    section.components.each do |name|
      entry = reference.fetch(name)
      declared = Lostcoords::Ui::Component.for(name)
      lines += [ "## #{name}", "" ]
      lines += labelled(host, :rails, [ "```ruby", entry[:signature], "```", "" ])
      tsx = entry.dig(:renderers, :tsx)
      lines += labelled(host, :typescript, [ "`#{tsx[:name]}`, from `#{tsx[:package]}`. Options are camelCase props, symbols are strings (`iconPosition: :end` is `iconPosition=\"end\"`), and the content is the children.", "", "```tsx", tsx[:signature], "```", "" ]) if tsx
      lines += options(entry[:options], shown)
      if entry[:parts]
        tsx_parts = tsx&.dig(:parts).to_a
        rails_parts = entry[:parts].map { |part| "- `#{part[:signature]}`#{part[:options].present? ? ": #{part[:options].map { option(it) }.join("; ")}" : ""}" }
        typescript_parts = entry[:parts].each_with_index.map do |part, index|
          signature = tsx_parts.dig(index, :signature).to_s
          "- #{signature.include?("\n") ? "\n  ```tsx\n#{signature.gsub(/^/, "  ")}\n  ```" : "`#{signature}`"}#{part[:options].present? ? ": #{part[:options].map { option(it) }.join("; ")}" : ""}"
        end
        lines += labelled(host, :rails, [ "Parts:", "", *rails_parts, "" ])
        lines += labelled(host, :typescript, [ "Parts:", "", *typescript_parts, "" ]) if tsx
      end
      events = declared&.surface&.fetch(:events).to_a
      lines += [ "Events: #{events.map { "`#{it}`" }.join(", ")}", "" ] if events.any? && declared.helpers.first == name
    end
    lines += accessibility(section)
    lines += examples(section, lines.join("\n").bytesize, host)
    lines.join("\n").gsub(/\n{3,}/, "\n\n").strip + "\n"
  end

  # A host's lines: bare for a host's own file, headed "Rails:" or "TypeScript:" in the file of both (host nil), and
  # none in the other host's.
  def self.labelled(host, owner, lines)
    return [] if host && host != owner

    host ? lines : [ "#{HOSTS.fetch(owner)}:", "", *lines ]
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
  def self.examples(section, size, host)
    first, *rest = section.examples
    chosen = [ first ]
    rest.sort_by { it.source.bytesize }.each do |example|
      break if chosen.size == EXAMPLES || size + chosen.sum { it.source.bytesize } + example.source.bytesize > BUDGET

      chosen << example
    end
    featured = rest.find { FEATURED.include?(it.specimen) }
    if featured && !chosen.include?(featured)
      with_feature = chosen.take(EXAMPLES - 1) << featured
      chosen = with_feature if with_feature.sum { it.source.bytesize } <= BUDGET
    end
    chosen |= rest.select { WORKFLOWS.include?(it.specimen) }
    [ "## Examples", "", *chosen.flat_map do |example|
      tsx = example.tsx(id: "my-#{section.id}")
      [ "#{example.title}:", "",
        *labelled(host, :rails, [ "```erb", example.source.gsub("EXAMPLE_ID", "my-#{section.id}"), "```", "" ]),
        *(tsx.available? ? labelled(host, :typescript, [ "```tsx", tsx.source, "```", "" ]) : []),
        *example.scripts.flat_map { [ "#{it[:label]}:", "", "```js", it[:source], "```", "" ] } ]
    end ]
  end

  # llms.txt: what the kit is, its rules in short, and one line per guide and component page,
  # each linking its Markdown (relative to llms.txt, so doc/forms.md is ui.lostcoords.com/doc/…).
  def self.index
    lines = [ "# lostcoords-ui", "", "> #{summary}", "" ]
    lines += [ "## Rules", "", *Lostcoords::Ui::Agents.rules, "" ]
    lines += [ "## Guides", "", *DocsGuides::ALL.map { "- [#{it.title}](doc/guides/#{it.slug}.md): #{it.summary}" }, "" ]
    lines += [ "## Components", "", "Unlisted helpers follow lc_<page>.", "",
      *Showcase.sections.map { "- [#{it.title}](doc/components/#{it.id}.md)#{": #{it.components.join(", ")}" unless it.components == [ :"lc_#{it.id}" ]}" }, "" ]
    lines += [ "## More", "", "- [llms-rails.txt](llms-rails.txt) and [llms-typescript.txt](llms-typescript.txt): every page in one file, with one host's code", "- [api.json](api.json): each helper's options, parts and examples", "- [contract.json](contract.json): every name an app may use",
      "- The installed gem holds the same Markdown for its version: `$(bundle info --path lostcoords-ui)/doc/`", "" ]
    lines.join("\n")
  end
  private_class_method :options, :option, :value, :accessibility, :examples, :labelled

  # llms-rails.txt and llms-typescript.txt: the index's summary, then every guide and component file with the
  # one host's code.
  def self.full(host)
    reference = DocsReference.components.index_by { it[:name] }
    [ "# lostcoords-ui (#{HOSTS.fetch(host)})", "", "> #{summary}", "",
      *DocsGuides::ALL.map { guide(it, host) }, *Showcase.sections.map { component(it, reference, host) } ].join("\n")
  end

  def self.summary
    "The component kit LOST COORDS projects use, for Rails with Turbo and for TypeScript with htmx. A Rails view calls lc_* helpers. A TypeScript view " \
      "writes the same components as JSX (<LcButton>, from @lostcoords/ui/jsx). Both give the same semantic HTML and ARIA, styled by one " \
      "Tailwind CSS v4 stylesheet in a cascade layer below your utilities. Rails needs Ruby 4.0, Rails 8.1 and importmap. TypeScript needs htmx 4.0.2 or later " \
      "and a bundler with code splitting. Built for #{Lostcoords::Ui.browser_floor} and later. Read the installed version's docs before using an option " \
      "you haven't seen: a keyword or prop no option takes raises, naming the option to use."
  end


  # Rendered HTML to Markdown: headings, paragraphs, lists, tables and code blocks. Navigation,
  # buttons, live demos and what screen readers skip are left out.
  class Html
    SKIPPED = "nav, button, script, template, svg, [aria-hidden=true], [data-example-preview], [data-docs-demo], [data-host-label], [data-slot=code-block-actions], .sr-only, [hidden]".freeze

    # host: nil keeps every [data-host-panel] and heads each run of them "Rails:" or "TypeScript:"; a host drops the
    # other's panels and heads nothing.
    def initialize(html, base:, host: nil)
      @root = Nokogiri::HTML5(html).at_css("main")
      @base = base
      @host = host
    end

    def markdown
      # The sources of a code block with a tab for each host are its host's panels, the hidden ones too.
      @root.css("[data-host-source]").each { |source| source.remove_attribute("hidden").then { source["data-host-panel"] = source["data-host-source"] } }
      @root.css(SKIPPED).each(&:remove)
      @root.css("[data-host-panel]").each { it.remove if @host && it["data-host-panel"] != @host.to_s }
      # What comes before the page's heading is its chrome.
      heading = @root.at_css("h1")
      heading&.ancestors&.take_while { it != @root }&.each { |ancestor| ancestor.xpath("preceding-sibling::*").each(&:remove) }
      heading&.xpath("preceding-sibling::*")&.each(&:remove)
      blocks(@root).join("\n\n").gsub(/\n{3,}/, "\n\n").strip + "\n"
    end

    private
      def blocks(node) = node.children.flat_map { block(it) }

      def block(child)
        return [] unless child.element?

        if (host = child["data-host-panel"]) && !@host
          head = host == @labelled ? [] : [ "#{HOSTS.fetch(host.to_sym)}:" ]
          @labelled = host
          # A panel wrapping blocks (code, a section) is read like any wrapper; a lone paragraph or table is a block itself.
          return head + (wrapper?(child) ? blocks(child) : element(child))
        end
        @labelled = nil
        element(child)
      end

      def wrapper?(node) = !%w[p pre ul ol dl table dt dd figcaption blockquote code h1 h2 h3 h4 h5 h6].include?(node.name)

      def element(child)
        case child.name
        when /\Ah([1-6])\z/ then [ "#{"#" * $1.to_i} #{inline(child)}" ]
        when "p", "dt", "dd", "figcaption" then [ inline(child) ].reject(&:empty?)
        when "pre" then [ code(child) ]
        when "ul", "ol" then [ list(child) ]
        when "dl" then [ terms(child) ]
        when "table" then [ table(child) ]
        when "blockquote" then [ inline(child).then { "> #{it}" } ]
        else
          if child.css("p, pre, ul, ol, table, h1, h2, h3, h4, h5, h6").any?
            blocks(child)
          else
            [ inline(child) ].reject(&:empty?)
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
