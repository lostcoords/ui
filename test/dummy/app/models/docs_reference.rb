module DocsReference
  singleton_class.include Rails.application.routes.url_helpers

  def self.components
    usages = Showcase.sections.flat_map { |section| section.examples.map { [ section, it, it.builders ] } }
    KitComponents.all.map do |component|
      examples = usages.filter_map do |section, example, builders|
        next unless builders.include?(component.name)

        { title: example.title, url: "#{Kiln.config.url}#{component_path(section.id)}", erb: example.source.gsub("EXAMPLE_ID", "my-component") }
      end
      owner = Showcase.owner(component.name)
      declared = Lostcoords::Ui::Component.for(component.name)
      parts = DocsParts.for(component.name).map do |part|
        { name: "#{part.receiver}.#{part.name}", signature: part.signature, **part.component.reference(part.taker).slice(:element, :options) }
      end
      { name: component.name, signature: component.signature, url: ("#{Kiln.config.url}#{component_path(owner.id, anchor: component.name)}" if owner),
        **declared.reference(component.name), parts: parts.presence, accessibility: declared.accessibility, examples: examples }.compact
    end
  end

  # What a keyword no option takes may be, as Lostcoords::Ui::Component parses it: an attribute of
  # the element it lands on (each helper's element:), data:, aria:, or any name with a hyphen.
  def self.html_attributes
    html = Lostcoords::Ui::Component::Html
    { global: (html::GLOBAL + %w[aria data]).sort, event_handlers: html::EVENTS.sort, hyphenated: true,
      elements: html::ELEMENTS.sort.to_h { |tag, names| [ tag, names.sort ] }, via: html::VIA.sort.to_h { |helper, names| [ helper, names.sort ] } }
  end

  def self.json
    JSON.pretty_generate({ library: "lostcoords-ui", adapter: "Rails", components: components, html_attributes: html_attributes, blocks: blocks, tokens: KitTokens.names, color_roles: KitTokens::COLORS, styles: KitBuilders.all.map(&:signature), browsers: Lostcoords::Ui::BROWSERS }) + "\n"
  end

  def self.blocks
    DocsBlocks.all.map do |block|
      {
        id: block.id, title: block.title, description: block.description, docs_only: true,
        url: "#{Kiln.config.url}#{block.url}", components: block.components, notes: block.notes,
        files: block.sources.map { |source| { path: source.label, language: source.language, source: source.content } }
      }
    end
  end

  def self.text
    lines = [ "# lostcoords-ui", "", "Rails rendering helpers with semantic HTML, native attributes and browser interactions.", "", "Install and styling: #{Kiln.config.url}#{installation_path}", "Theming: #{Kiln.config.url}#{theming_path}", "Performance: #{Kiln.config.url}#{performance_path}", "Fast pages: #{Kiln.config.url}#{fast_pages_path}", "Forms: #{Kiln.config.url}#{forms_path}", "Requests: #{Kiln.config.url}#{requests_path}", "Turbo: #{Kiln.config.url}#{turbo_path}", "Testing your app: #{Kiln.config.url}#{testing_path}", "Browser support: #{Kiln.config.url}#{browser_support_path}", "API JSON: #{Kiln.config.url}/api.json", "", "Tailwind CSS v4 is required. Install the gem once; the Rails engine exposes all lc_* helpers without per-component imports.", "The engine includes a default light and dark theme. Override CSS variables only as needed. Use class: to merge Tailwind utilities, data: and aria: for native attributes. Block helpers capture Rails ERB.", "lc_button_to keeps Rails form, method and CSRF semantics. Each host application's lockfile pins its version.", "Supported browsers: #{Lostcoords::Ui.browser_floor} and later. Turn older ones away with `allow_browser versions: Lostcoords::Ui::BROWSERS`.", "" ]
    lines += [ "## Theme colors", "", "Override only the roles you need. Soft status backgrounds are generated automatically. Primary controls actions, links, selection and focus.", "" ]
    KitTokens::COLORS.each { |name, description| lines << "- `#{name}`: #{description}" }
    lines << ""
    components.each do |component|
      lines += [ "## #{component[:name]}", "", *([ component[:url], "" ] if component[:url]), "```ruby", component[:signature], *component[:parts]&.map { it[:signature] }, "```", "" ]
      component[:examples].each do |example|
        lines += [ "#{example[:title]}: #{example[:url]}", "", "```erb", example[:erb], "```", "" ]
      end
    end
    lines += [ "## Blocks", "", "Docs-only composition examples: #{Kiln.config.url}#{blocks_path}", "Copy and adapt the example files. Blocks are not importable library components.", "" ]
    blocks.each do |block|
      lines += [ "### #{block[:title]}", "", block[:description], block[:url], "" ]
      block[:notes].each { |note| lines += [ note, "" ] }
      block[:files].each do |file|
        lines += [ file[:path], "", "```#{file[:language]}", file[:source], "```", "" ]
      end
    end
    lines += [ "## Your own elements", "", "Components carry lc-* classes, and a utility class on one wins by cascade layer. lc_tw merges utility classes for markup of your own.", "" ]
    lines.concat(KitBuilders.all.map { |builder| "- `#{builder.signature}`" })
    lines.join("\n") + "\n"
  end
end
