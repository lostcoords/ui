module DocsReference
  singleton_class.include Rails.application.routes.url_helpers

  # Every component's reference. It reads every example of every page, so it is built once per
  # process: api.json, llms-full.txt and each of doc/components/*.md need it, and building it for
  # each of those made the docs export take minutes. A reload in development drops the module.
  def self.components = @components ||= build_components

  def self.build_components
    usages = Showcase.sections.flat_map { |section| section.examples.map { [ section, it, it.builders ] } }
    KitComponents.all.map do |component|
      used = usages.select { |_, _, builders| builders.include?(component.name) }
      examples = used.map do |section, example, _|
        { title: example.title, url: "#{Kiln.config.url}#{component_path(section.id)}", erb: example.source.gsub("EXAMPLE_ID", "my-component") }
      end
      owner = Showcase.owner(component.name)
      declared = Lostcoords::Ui::Component.for(component.name)
      parts = DocsParts.for(component.name).map do |part|
        { name: "#{part.receiver}.#{part.name}", signature: part.signature, **part.component.reference(part.taker).slice(:element, :options) }
      end
      url = ("#{Kiln.config.url}#{component_path(owner.id, anchor: component.name)}" if owner)
      reference = declared.reference(component.name)
      { name: component.name, signature: component.signature, url:, **reference, parts: parts.presence, accessibility: declared.accessibility, examples:,
        renderers: renderers(component, reference, DocsParts.for(component.name), used, examples) }.compact
    end
  end

  # How each renderer writes a component: its name, signature and examples, and for TSX the props as
  # the component takes them. A renderer that has no component for it is not listed (rails always is).
  def self.renderers(component, reference, parts, used, examples)
    rails = { name: component.name.to_s, signature: component.signature, examples: examples.map { { title: it[:title], url: it[:url], source: it[:erb] } } }
    return { rails: } unless component.tsx?

    tsx = used.filter_map do |section, example, _|
      result = example.tsx
      { title: example.title, url: "#{Kiln.config.url}#{component_path(section.id)}", source: result.source } if result.available?
    end
    props = reference[:options].map { |option| option.merge(name: DocsTsx.camel(option[:name]), doc: DocsTsx.prose(option[:doc])) }
    { rails:, tsx: { name: component.tsx_name, package: DocsTsx::PACKAGE, import: %(import { #{component.tsx_name} } from "#{DocsTsx::PACKAGE}"), signature: component.tsx_signature,
                     props:, parts: parts.map { { name: it.receiver + "." + it.name.to_s, signature: it.tsx_signature } }.presence, examples: tsx } }
  end

  # The document-level features and the hosts that load each (the Turbo host loads all of them; the
  # htmx host those that don't import Turbo), and each host's entry.
  def self.features
    Lostcoords::Ui::Features.all.map { |feature| { module: feature.module_name, selector: feature.selector, hosts: Lostcoords::Ui::HostLoaders.hosts(feature.module_name) } }
  end

  HOSTS = {
    turbo: { renderers: %w[rails], import: %(import "lostcoords/ui" (importmap) or import "@lostcoords/ui/hosts/turbo"), guide: "/turbo" },
    htmx: { renderers: %w[tsx], import: %(import "htmx.org"; import "@lostcoords/ui/hosts/htmx" (built with code splitting)), guide: "/htmx" }
  }.freeze

  # What a keyword no option takes may be, as Lostcoords::Ui::Component parses it: an attribute of
  # the element it lands on (each helper's element:), data:, aria:, or any name with a hyphen.
  def self.html_attributes
    html = Lostcoords::Ui::Component::Html
    { global: (html::GLOBAL + %w[aria data]).sort, event_handlers: html::EVENTS.sort, hyphenated: true,
      elements: html::ELEMENTS.sort.to_h { |tag, names| [ tag, names.sort ] }, via: html::VIA.sort.to_h { |helper, names| [ helper, names.sort ] } }
  end

  def self.json
    JSON.pretty_generate({ library: "lostcoords-ui", adapters: { rails: "lostcoords-ui (gem), ERB helpers, Turbo", tsx: "@lostcoords/ui/html (@lostcoords/ui-tsf on tsf), JSX components, htmx" }, hosts: HOSTS, features: features, components: components, html_attributes: html_attributes, tokens: KitTokens.names, color_roles: KitTokens::COLORS, styles: KitBuilders.all.map(&:signature), browsers: Lostcoords::Ui::BROWSERS }) + "\n"
  end
end
