module DocsReference
  singleton_class.include Rails.application.routes.url_helpers

  # Every component's reference. It reads every example of every page, so it is built once per
  # process: api.json, llms-full.txt and each of doc/components/*.md need it, and building it for
  # each of those made the docs export take minutes. A reload in development drops the module.
  def self.components = @components ||= build_components

  def self.build_components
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
end
