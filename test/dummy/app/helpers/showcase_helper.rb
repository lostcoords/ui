module ShowcaseHelper
  # The header's brand mark, inlined so it follows the browser's color scheme. Raster copies in public/ serve
  # favicon services that skip SVG.
  FAVICON = <<~SVG.squish.freeze
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none">
    <style>path{stroke:#111}@media (prefers-color-scheme:dark){path{stroke:#fff}}</style>
    <path d="M7 3v18h18M3 7h18v18M14 9v10M9 14h10" stroke-width="2"/></svg>
  SVG

  def showcase_favicon_tag
    safe_join([
      tag.link(rel: "icon", href: "/favicon.ico", sizes: "32x32"),
      tag.link(rel: "icon", type: "image/svg+xml", href: "data:image/svg+xml,#{ERB::Util.url_encode(FAVICON)}"),
      tag.link(rel: "apple-touch-icon", href: "/apple-touch-icon.png")
    ], "\n    ")
  end

  def showcase_components(section)
    components = KitComponents.all.index_by(&:name)
    section.components.map { |name| components.fetch(name) }
  end

  # Helpers the section's examples call that another page documents, with a link to that page's entry.
  def showcase_related(section)
    section.related.filter_map do |name|
      owner = Showcase.owner(name)
      [ name, component_path(owner.id, anchor: name) ] if owner
    end
  end

  def showcase_title(example, _index) = example.title

  def showcase_source(example, id:)
    example.source.gsub("EXAMPLE_ID", id)
  end

  def highlight_source(source, language: :erb)
    safe_join(SourceCode.tokens(source, language: language).map do |type, text|
      type ? tag.span(text, class: SourceCode::STYLES.fetch(type), data: { syntax: type }) : text
    end)
  end

  def showcase_parameters(signature)
    node = Prism.parse("def #{signature}; end").value.statements.body.first.parameters
    return [] unless node

    (node.requireds + node.optionals + node.posts + node.keywords + [ node.rest, node.keyword_rest, node.block ].compact).map do |parameter|
      default = case parameter
      when Prism::KeywordRestParameterNode then "{}"
      when Prism::BlockParameterNode then "Captured block"
      else parameter.respond_to?(:value) ? parameter.value.slice : "Required"
      end
      [ parameter.name, default ]
    end
  end

  # The Values column of a helper's inputs table: the values its component declares, or what the
  # input takes.
  def showcase_choices(name, signature, parameter)
    if (option = showcase_option(name, parameter))
      return option.values.map { |value| SHOWCASE_VALUE_NAMES.fetch(value) { value.inspect } }.join(" · ") if option.values
    end
    return "Heroicon name; spacing is handled automatically" if parameter == :icon
    return "Native HTML attributes; class:, data: and aria: merge with defaults" if %i[attrs attributes].include?(parameter)
    return "form_with's own options, such as model: and url:" if parameter == :form_with
    return "Captured Rails ERB content" if showcase_parameters(signature).to_h[parameter] == "Captured block"
    return "Accessible name, visible where applicable" if parameter == :label
    return "true · false" if %w[true false].include?(showcase_parameters(signature).to_h[parameter])

    "—"
  end

  # The Description column: the option's line from its component's declaration, or for a
  # positional argument or the rest, what that argument is.
  def showcase_description(name, parameter)
    showcase_option(name, parameter)&.doc || SHOWCASE_ARGUMENTS[parameter]
  end

  SHOWCASE_ARGUMENTS = {
    content: "What it shows; or pass a block", label: "Its accessible name", title: "Its title",
    url: "Where it goes", href: "Where it goes", name: "The form field's name", text: "Its text",
    message: "What it says; or pass a block", heading: "The heading over the group", icon: "A Heroicon name",
    items: "The trail, as [label, url] pairs; the last is the current page", errors: "An ActiveModel::Errors, or messages",
    choices: "The options, as for options_for_select", attributes: "HTML attributes for its root element",
    attrs: "HTML attributes for its root element", form_with: "form_with's own options, such as model: and url:",
    block: "Its content", content_block: "Its content", value: "The value it shows",
    target: "The id of the element it skips to", classes: "Class lists to merge, later ones winning"
  }.freeze

  SHOWCASE_VALUE_NAMES = { Numeric => "a spacing step", Integer => "an integer", ActiveSupport::SafeBuffer => "rendered HTML" }.freeze

  def showcase_option(name, parameter)
    Lostcoords::Ui::Component.for(name)&.options_for(name)&.find { |option| option.name == parameter } if name.to_s.start_with?("lc_")
  end
end
