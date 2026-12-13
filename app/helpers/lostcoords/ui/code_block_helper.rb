module Lostcoords::Ui
  module CodeBlock
    extend Component
    # The names the language tag shows, for the languages a block is most often given. Another language shows as it is written.
    LANGUAGES = { erb: "ERB", ruby: "Ruby", tsx: "TSX", typescript: "TypeScript", javascript: "JavaScript", css: "CSS", html: "HTML", shell: "Shell", json: "JSON", yaml: "YAML", text: "Text" }.freeze
  end

  module CodeBlockHelper
    # Source code in a block that scrolls on its own, has a copy button and shows its first max_lines:
    # lines before a button that shows the rest. The block is the code, as the highlighted markup you
    # build from it: lc_code_block(source, language: :ruby) { |code| highlight(code) } yields the source
    # and writes what the block returns; without a block it writes the source as text.
    #
    # With one source it has no header: its language and the copy button are a chip in the top-right
    # corner. With several, a compact header holds a tab for each (the tabs of lc_tabs, where arrow keys move
    # between them) and, at the end, the shown source's language and copy button, over a hairline:
    #
    #   lc_code_block(label: "Greeting") do |code|
    #     code.source "<%= lc_button \"Save\" %>", label: "Rails", language: :erb, icon: "..."
    #     code.source "<LcButton>Save</LcButton>", label: "TypeScript", language: :tsx
    #   end
    #
    # attached: squares its corners and draws a hairline on top, so it joins what sits above it inside a
    # surface that rounds both, such as the preview in a card with no padding. The copy button always shows; copy: :hover shows it
    # while a pointer is over the block or focus is in it.
    def lc_code_block(source = nil, **options, &block)
      CodeBlock.parse(options) => [ { id:, language:, title:, label:, max_lines:, copy:, attached: }, attributes ]
      lc_label!(id, :id) unless id.nil?
      lc_label!(label, :label) unless label.nil?
      raise ArgumentError, "max_lines must be a positive integer or nil" unless max_lines.nil? || (max_lines.is_a?(Integer) && max_lines.positive?)

      builder = Parts::CodeBlock.new(self, language)
      if source.nil?
        raise ArgumentError, "lc_code_block needs a source or a block that adds them with code.source" unless block

        capture(builder, &block)
        raise ArgumentError, "lc_code_block needs at least one source" if builder.sources.empty?
      else
        builder.source(source, language: language, title: title, &block)
      end
      id ||= "lc-code-block-#{SecureRandom.alphanumeric(8)}"
      sources = builder.sources
      tabbed = sources.size > 1
      raise ArgumentError, "title: names a block with one source; give each source in a block its own label:" if tabbed && title
      raise ArgumentError, "a block with several sources needs label: to name its tab list" if tabbed && label.nil?

      bodies = sources.each_with_index.map { |entry, index| lc_code_block_source(entry, id, index, tabbed, label, max_lines, copy) }
      expand = lc_code_block_expand(id, sources.size) if max_lines && sources.any? { it.lines > max_lines }
      header = lc_code_block_header(sources, id, label) if tabbed
      root = { id: id, class: lc_class("lc-code-block", (:attached if attached)),
        data: { slot: "code-block", controller: ("lc-tabs" if tabbed), copy: (:hover if copy == :hover), lc_max_lines: max_lines } }
      root[:data][:controller] = [ "lc-code-block", root[:data][:controller] ].compact.join(" ")
      tag.div(safe_join([ header, *bodies, expand ].compact), **lc_attributes(root, attributes, { style: ("--_lc-code-block-lines: #{max_lines}" if max_lines) }.compact))
    end

    private
      # The tab list: one tab for each source, with its icon.
      def lc_code_block_header(sources, id, label)
        tabs = sources.each_with_index.map do |entry, index|
          active = index.zero?
          icon = lc_icon_badge(icon: entry.icon, size: 6, aria: { hidden: true }) if entry.icon
          tag.button(safe_join([ icon, entry.label ].compact), type: "button", role: "tab", id: "#{id}-#{index}-tab", tabindex: (active ? 0 : -1),
            aria: { selected: active, controls: "#{id}-#{index}-panel" }, data: { slot: "tabs-trigger", value: entry.value })
        end
        tag.div(tag.div(safe_join(tabs), role: "tablist", aria: { label: label }, data: { slot: "code-block-tabs" }), data: { slot: "code-block-header" })
      end

      # One source: its language and copy button, then the code. With several sources it is a tab's panel.
      def lc_code_block_source(entry, id, index, tabbed, label, max_lines, copy)
        pre_id = tabbed ? "#{id}-#{index}-code" : "#{id}-code"
        name = [ label, entry.label || CodeBlock::LANGUAGES.fetch(entry.language&.to_sym, entry.language) ].compact.join(", ").presence
        language_name = CodeBlock::LANGUAGES.fetch(entry.language&.to_sym, entry.language&.to_s) if entry.language
        copy_label = lc_t("lostcoords.ui.code_block.copy", label: name || lc_t("lostcoords.ui.code_block.label"))
        chip = tag.div(safe_join([ (tag.span(entry.title, data: { slot: "code-block-title" }) if entry.title), (tag.span(language_name, data: { slot: "code-block-language" }) if language_name),
          tag.span(lc_copy_button(copy_label, source: pre_id, icon_only: true, size: :sm), data: { slot: "code-block-copy" }) ].compact), data: { slot: "code-block-actions" })
        truncated = max_lines && entry.lines > max_lines
        code = tag.pre(tag.code(entry.content, data: { language: entry.language }), id: pre_id, tabindex: 0, **(name && !tabbed ? { role: "region", aria: { label: name } } : {}), data: { slot: "code-block-code" })
        defaults = tabbed ? { role: "tabpanel", id: "#{id}-#{index}-panel", hidden: index.positive?, aria: { labelledby: "#{id}-#{index}-tab" }, data: { slot: "tabs-panel" } } : {}
        tag.div(safe_join([ chip, code, (tag.div(nil, data: { slot: "code-block-fade" }, aria: { hidden: true }) if truncated) ]), **lc_attributes({ data: { slot: "code-block-source", truncated: (true if truncated) } }, defaults.merge(entry.attributes)))
      end

      # The button that shows the rest of a long source.
      def lc_code_block_expand(id, count)
        controls = Array.new(count) { |index| count == 1 ? "#{id}-code" : "#{id}-#{index}-code" }.join(" ")
        tag.div(lc_button(lc_t("lostcoords.ui.code_block.expand"), variant: :ghost, size: :sm, block: true, aria: { expanded: false, controls: controls },
          data: { action: "lc-code-block#toggle", expand_label: lc_t("lostcoords.ui.code_block.expand"), collapse_label: lc_t("lostcoords.ui.code_block.collapse") }), data: { slot: "code-block-expand" })
      end
  end
end
