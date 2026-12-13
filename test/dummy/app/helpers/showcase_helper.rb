module ShowcaseHelper
  def showcase_favicon_tag
    safe_join([
      tag.link(rel: "icon", href: "/favicon.ico", sizes: "32x32"),
      tag.link(rel: "icon", type: "image/svg+xml", href: "/icon.svg", sizes: "any"),
      tag.link(rel: "apple-touch-icon", href: "/apple-touch-icon.png")
    ], "\n    ")
  end

  SITE = "LOST COORDS UI".freeze
  SITE_TITLE = "#{SITE}: components for Rails and TypeScript".freeze
  SITE_DESCRIPTION = "One component kit for Rails with Turbo and for TypeScript with htmx. Live examples in ERB and TSX, every option, and the API reference.".freeze

  # The page's <title>: the component or guide, then the site; the home page says what the kit is.
  def showcase_page_title
    name = @section&.title || DocsGuides.find(action_name.dasherize)&.title || (action_name == "components" ? "Components" : nil)
    name ? "#{name} · #{SITE}" : SITE_TITLE
  end

  def showcase_page_description
    return Showcase.description(@section.id).to_s.squish if @section
    DocsGuides.find(action_name.dasherize)&.summary || SITE_DESCRIPTION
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

  # The example as TSX, with the import of the components it uses, for the code block's TSX panel.
  def showcase_tsx(example, id: "my-component", import: false)
    result = example.tsx(id:)
    result.available? && import ? DocsTsx::Result.new(DocsTsx.import(result.source) + result.source, nil) : result
  end

  HOST_NAMES = { rails: "Rails", typescript: "TypeScript" }.freeze
  LANGUAGE_NAMES = { erb: "ERB", ruby: "Ruby", tsx: "TSX", javascript: "JavaScript", css: "CSS", shell: "Shell", text: "Output" }.freeze
  Snippet = Data.define(:source, :language, :label, :max_lines)

  # The sources one host shows, as snippets. value is a String (in the host's language), a hash
  # { source:, language:, label: }, a DocsTsx::Result (its source, or why it has none), or an array of those.
  # language: is what a bare Rails String is written in; a bare TypeScript one is TSX.
  def showcase_snippets(host, value, language:)
    Array.wrap(value).map do |item|
      case item
      when DocsTsx::Result
        item.available? ? Snippet.new(item.source, :tsx, nil, 10) : Snippet.new("// No TSX spelling yet: #{item.blocked}.", :tsx, nil, nil)
      when Hash then Snippet.new(item.fetch(:source), item.fetch(:language, host == :rails ? language : :tsx), item[:label], 10)
      else Snippet.new(item.to_s, host == :rails ? language : :tsx, nil, 10)
      end
    end
  end

  HOST_ICONS = { rails: "rubyonrails", typescript: "typescript" }.freeze
  # The mark's width inside its tile, so the two weigh the same: Rails' mark is wide and open, TypeScript's a filled square.
  HOST_MARKS = { sm: { tile: "size-5 rounded-md", rails: "w-3.5", typescript: "w-2.5" }, lg: { tile: "size-8 rounded-lg", rails: "w-5.5", typescript: "w-4" } }.freeze

  # A host's Simple Icons mark (app/assets/icons, with its source and licence), white on a tile in the host's colour
  # (--docs-host-rails, --docs-host-typescript): the same in the code tabs, the host picker and the hero tags. size: :sm
  # is for a label's line, :lg for a card. Decoration; the name beside it names the host.
  def showcase_host_mark(host, size: :sm)
    sizes = HOST_MARKS.fetch(size)
    svg = Rails.root.join("app/assets/icons/#{HOST_ICONS.fetch(host)}.svg").read.sub(/<svg role="img"/, "<svg").sub(%r{<title>.*?</title>}, "")
    svg = svg.sub("<svg ", %(<svg aria-hidden="true" class="#{sizes.fetch(host)}" style="fill: #fff" ))
    tag.span(svg.html_safe, class: "inline-flex #{sizes.fetch(:tile)} shrink-0 items-center justify-center", style: "background: var(--docs-host-#{host})", aria: { hidden: true }) # rubocop:disable Rails/OutputSafety -- a file of this app
  end

  def showcase_language_name(language) = LANGUAGE_NAMES.fetch(language, language.to_s)

  def highlight_source(source, language: :erb)
    safe_join(SourceCode.tokens(source, language: language).map do |type, text|
      type ? tag.span(text, class: SourceCode::STYLES.fetch(type), data: { syntax: type }) : text
    end)
  end
end
