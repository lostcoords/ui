
# The documents behind the docs search dialog, served as /search.json. MiniSearch indexes
# them in the browser, so search works the same on the dev server and the static export.
#
# Named entries (components, helpers, examples, color roles) come from the models.
# Their text and every other section's come from the rendered pages, through Kiln.render: each
# element with an id that holds a heading is one section, and its visible text is what search
# matches. During a build each page renders once, shared with the build.
module DocsSearch
  singleton_class.include Rails.application.routes.url_helpers

  GROUPS = {
    "Guides" => "book-open",
    "Components" => "squares-2x2",
    "Helpers" => "code-bracket",
    "Examples" => "eye",
    "Color roles" => "swatch"
  }.freeze

  Document = Data.define(:group, :title, :detail, :url, :keywords, :text, :code, :featured) do
    def initialize(group:, title:, detail:, url:, keywords: "", text: "", code: "", featured: false) = super
  end

  HEADINGS = "h1, h2, h3, h4".freeze
  # Demos and navigation repeat across pages, so they would drown the prose out. Code is kept apart (see CODE_WORD).
  SKIPPED = "svg, script, template, nav, button, details, [aria-hidden=true], [data-example-preview]".freeze
  # The words of each section's code blocks, both hosts' (a TSX prop, a Ruby keyword, a shell command), each
  # once, in the document's own field so a code word ranks below a word of prose.
  CODE_WORD = /[A-Za-z][\w:-]{2,}/
  HEADING_TAGS = %w[h1 h2 h3 h4].freeze
  # Every component page repeats these intros word for word, so they would match everywhere.
  PAGE_PARTS = %w[usage examples api].freeze

  # Rendering every page takes seconds, so the dev server keeps the index until a source file changes.
  def self.json
    sources = Dir[Rails.root.join("app/{views,models,helpers}/**/*"), Lostcoords::Ui::Engine.root.join("{app,lib}/**/*").to_s]
    digest = sources.sum { |path| File.mtime(path).to_f }
    @json = nil unless @digest == digest
    @digest = digest
    @json ||= JSON.generate(icons: GROUPS, documents: documents.map(&:to_h)) + "\n"
  end

  def self.documents
    all = Showcase.sections
    chunks = pages(all).to_h { |url| [ url, sections(Kiln.render(url), url).except(*PAGE_PARTS.map { |id| "#{url}##{id}" }) ] }
    named = named_documents(all).map do |document|
      next document if document.group == "Color roles"

      chunk = chunks[document.url.split("#").first]&.delete(document.url) || {}
      document.with(text: [ document.text, chunk[:text] ].compact_blank.join(" "), code: chunk[:code].to_s)
    end

    guides = [ *DocsGuides.paths, component_path(:foundations) ].flat_map do |url|
      page_title = chunks[url][url][:title]
      chunks.delete(url).map do |anchor, chunk|
        top = anchor == url
        Document.new(group: "Guides", title: chunk[:title], detail: top ? chunk[:text].split(/(?<=\.)\s/).first : page_title, url: anchor, text: chunk[:text], code: chunk[:code], featured: top)
      end
    end

    # Whatever is left on component pages (usage notes, extra sections) belongs to the page's own entry.
    named = named.map do |document|
      own = chunks.delete(document.url)&.values
      next document unless own

      rest = own.map { |chunk| "#{chunk[:title]} #{chunk[:text]}" }
      document.with(text: [ document.text, *rest ].compact_blank.join(" "), code: words([ document.code, *own.map { it[:code] } ].join(" ")))
    end

    extras = [
      Document.new(group: "Guides", title: "All components", detail: "Every component, A to Z.", url: components_path, featured: true),
      Document.new(group: "Guides", title: "api.json", detail: "The machine-readable reference for agents and tooling.", url: "/api.json", keywords: "json api agents llm"),
      Document.new(group: "Guides", title: "llms.txt", detail: "An index of the docs for language models.", url: "/llms.txt", keywords: "agents llm ai"),
      Document.new(group: "Guides", title: "llms-rails.txt", detail: "Every page as Markdown, with the Rails code.", url: "/llms-rails.txt", keywords: "agents llm ai markdown"),
      Document.new(group: "Guides", title: "llms-typescript.txt", detail: "Every page as Markdown, with the TypeScript code.", url: "/llms-typescript.txt", keywords: "agents llm ai markdown")
    ]
    guides + extras + named
  end

  def self.named_documents(all)
    components = KitComponents.all
    owners = all.flat_map { |section| section.components.map { |name| [ name, section ] } }.to_h
    # Example#builders rebuilds the component list on every call; one list serves every example here.
    names = components.map(&:name)
    helpers = ->(example) { example.source.scan(/\blc_\w+/).uniq.map(&:to_sym) & names }

    [
      *all.reject { |section| section.id == :foundations }.sort_by(&:title).map do |section|
        Document.new(group: "Components", title: section.title, detail: section.description, url: component_path(section.id), keywords: section.components.join(" "))
      end,
      *components.filter_map do |component|
        next unless (owner = owners[component.name])

        parts = DocsParts.for(component.name)
        Document.new(group: "Helpers", title: component.name.to_s, detail: owner.title, url: component_path(owner.id, anchor: component.name),
          keywords: parts.map(&:name).join(" "), text: [ component.signature, *parts.map(&:signature) ].join(" "))
      end,
      *all.flat_map do |section|
        section.examples.each_with_index.map do |example, index|
          Document.new(group: "Examples", title: example.title, detail: section.title, url: component_path(section.id, anchor: "example-#{index}"), keywords: [ section.title, *helpers.(example) ].join(" "))
        end
      end,
      *KitTokens::COLORS.map do |name, description|
        Document.new(group: "Color roles", title: name.to_s, detail: description, url: theming_path(anchor: "color-roles"), keywords: "color token")
      end
    ]
  end

  # Every page with prose: the guides and each component.
  def self.pages(all)
    [ *DocsGuides.paths, *all.map { component_path(it.id) } ]
  end

  # { url => { title:, text: } } for the page itself and each section on it. Each piece of text
  # belongs to the closest section around it; text outside every section belongs to the page.
  def self.sections(html, url)
    document = Nokogiri::HTML5(html)
    root = document.at_css("main") || document.body
    root.css(SKIPPED).each(&:remove)
    chunks = Hash.new { |hash, key| hash[key] = { title: nil, text: +"", code: +"" } }
    chunks[url][:title] = root.at_css("h1")&.text&.squish
    walk = lambda do |node, key|
      if node.text?
        chunks[key][:text] << " " << node.text
        return
      end
      return if !node.element? || HEADING_TAGS.include?(node.name)
      return chunks[key][:code] << " " << node.text if node.name == "pre"

      if (anchor = anchor(node)) && node != root
        key = "#{url}##{anchor[:id]}"
        chunks[key][:title] ||= anchor[:heading].text.squish
      end
      node.children.each { |child| walk.(child, key) }
    end
    root.children.each { |child| walk.(child, url) }
    chunks.transform_values { |chunk| { title: chunk[:title], text: chunk[:text].squish, code: words(chunk[:code]) } }.reject { |_, chunk| chunk[:title].blank? }
  end

  # The distinct words of some code, in order.
  def self.words(code) = code.scan(CODE_WORD).uniq.join(" ")

  # A section is an element with an id that holds a heading, or a block whose first child is a
  # heading with the id, as each entry in the API reference is.
  def self.anchor(node)
    if node["id"] && (heading = node.at_css(HEADINGS))
      { id: node["id"], heading: }
    elsif (first = node.element_children.first) && HEADING_TAGS.include?(first.name) && first["id"]
      { id: first["id"], heading: first }
    end
  end
  private_class_method :named_documents, :pages, :sections, :words, :anchor
end
