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

  # The section's components that declare how a keyboard works them or what they tell assistive
  # technology, each once, with the helper that names it.
  def showcase_accessible(section)
    section.components.filter_map { |name| [ name, Lostcoords::Ui::Component.for(name) ] }
      .uniq { |_, component| component }.select { |_, component| component&.accessibility }
  end

  # A key as lc_kbd writes it: "ArrowDown" is "down", "Shift+Tab" "shift+tab".
  def showcase_key(key)
    return "A letter" if key == :letter

    lc_kbd(key.split(/\+(?!\z)/).map { |part| part.sub(/\AArrow/, "").downcase }.join("+"))
  end

  # A role as markup writes it, role="tablist"; an attribute or an element as it is.
  def showcase_aria_name(name) = name.sub(/\Arole=(.+)\z/, 'role="\1"')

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
end
