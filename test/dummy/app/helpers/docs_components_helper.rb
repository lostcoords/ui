# Components only the docs site uses. lc_code_block was a kit helper until 0.18.0: copy it from here if an app needs one.
module DocsComponentsHelper
  # id: is generated when omitted. The <pre> is a named region only when label: or title: names it, so a
  # page of unnamed snippets does not fill the landmark list with identical entries. host: (:rails or :typescript)
  # names the block's host in its header, with its mark. tabs: true makes that a Rails and TypeScript tablist. language_tag: names the language by the copy button. The panel that wraps a host's blocks
  # (showcase/_source_code) is what hides for the other host; the stylesheet reads <html data-host>, which the
  # layout sets before the first paint.
  def lc_code_block(source, id: nil, language: nil, title: nil, label: nil, max_lines: 10, host: nil, tabs: false, language_tag: false, **attributes, &block)
    lc_label!(id, :id) unless id.nil?
    lc_label!(title, :title) unless title.nil?
    lc_label!(label, :label) unless label.nil?
    id ||= "lc-code-block-#{@lc_code_block_count = (@lc_code_block_count || 0) + 1}"
    label ||= title
    raise ArgumentError, "max_lines must be a positive integer or nil" unless max_lines.nil? || (max_lines.is_a?(Integer) && max_lines.positive?)

    source = String.new(source.to_s)
    content = block ? capture(source, &block) : source
    truncated = !max_lines.nil? && source.lines.size > max_lines
    defaults = {
      id: id, class: "lc-code-block group/code-block relative min-h-15 overflow-hidden rounded-2xl lc-squircle bg-tile",
      data: { controller: "lc-code-block", action: "lc-copy:error->lc-code-block#copyFailed" }
    }
    render "docs/code_block", id: id, language: language, title: title, label: label, host: host, tabs: tabs, language_tag: language_tag,
      copy_label: lc_t("lostcoords.ui.code_block.copy", label: label || lc_t("lostcoords.ui.code_block.label")),
      content: content, truncated: truncated, max_lines: max_lines,
      attributes: docs_attributes(defaults, attributes)
  end

  private
    # The docs' own elements: the caller's attributes over the element's, classes merged and
    # controllers joined.
    def docs_attributes(defaults, attributes)
      defaults.merge(attributes.to_h.symbolize_keys) do |key, own, given|
        next lc_tw(own, given) if key == :class
        next given unless own.is_a?(Hash)

        own.merge(given) { |name, ours, theirs| %i[controller action].include?(name) ? "#{ours} #{theirs}" : theirs }
      end
    end
end
