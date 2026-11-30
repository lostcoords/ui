# Components only the docs site uses. They were kit helpers until 0.18.0: copy them from here if an app needs one.
module DocsComponentsHelper
  DOCS_SHELL = "lc-docs-shell mx-auto flex w-full max-w-360 gap-10 px-5 sm:px-8 lg:px-10"
  DOCS_SHELL_ASIDE = "sticky top-(--lc-sticky-offset,0rem) hidden h-[calc(100dvh-var(--lc-sticky-offset,0rem))] shrink-0 overflow-y-auto"

  # id: is generated when omitted. The <pre> is a named region only when label: or title: names it, so a
  # page of unnamed snippets does not fill the landmark list with identical entries.
  def lc_code_block(source, id: nil, language: nil, title: nil, label: nil, max_lines: 10, **attributes, &block)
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
    render "docs/code_block", id: id, language: language, title: title, label: label,
      copy_label: lc_t("lostcoords.ui.code_block.copy", label: label || lc_t("lostcoords.ui.code_block.label")),
      content: content, truncated: truncated, max_lines: max_lines,
      attributes: docs_attributes(defaults, attributes)
  end

  # A sidebar, the page and an optional "On this page" column. navigation: is the sidebar, usually
  # lc_nav_list; it also fills a collapsible menu above the page below lg. contents: is usually lc_toc
  # and shows from xl. main: adds attributes to the <main>, such as a max width for reading pages.
  def lc_docs_shell(navigation:, contents: nil, menu_label: lc_t("lostcoords.ui.docs_shell.menu"), sidebar_label: lc_t("lostcoords.ui.docs_shell.sidebar"), main: {}, **attributes, &block)
    lc_label!(menu_label, :menu_label)
    lc_label!(sidebar_label, :sidebar_label)
    raise ArgumentError, "lc_docs_shell needs navigation:" if navigation.blank?

    chevron = lc_icon("chevron-down", **{ class: "size-4 transition-transform duration-(--lc-motion-quick) group-open/menu:rotate-180", "aria-hidden": true })
    menu = tag.details(class: "group/menu relative z-raised rounded-2xl lc-squircle bg-muted lg:hidden", data: { slot: "docs-shell-menu" }) do
      safe_join([
        tag.summary(safe_join([ menu_label, chevron ]), class: "flex min-h-12 cursor-pointer list-none items-center justify-between gap-content px-4 text-label [&::-webkit-details-marker]:hidden"),
        tag.div(navigation, class: "max-h-[60dvh] overflow-y-auto p-3 pt-0")
      ])
    end
    page = tag.main(**docs_attributes({ id: "main", tabindex: -1, class: "isolate min-w-0 flex-1 py-5 outline-none lg:py-10", data: { slot: "docs-shell-main" } }, main)) do
      safe_join([ menu, tag.div(capture(&block), class: "pt-6 lg:pt-0") ])
    end

    tag.div(**docs_attributes({ class: DOCS_SHELL, data: { slot: "docs-shell" } }, attributes)) do
      safe_join([
        tag.aside(navigation, tabindex: 0, aria: { label: sidebar_label }, class: lc_tw(DOCS_SHELL_ASIDE, "lc-docs-shell__sidebar w-52 py-8 pe-4 lg:block"),
          data: { slot: "docs-shell-sidebar", controller: "lc-scroll-keeper", lc_scroll_keeper_key_value: "lc-docs-shell" }),
        page,
        (tag.aside(contents, class: lc_tw(DOCS_SHELL_ASIDE, "w-44 py-12 ps-4 xl:block"), data: { slot: "docs-shell-contents" }) if contents.present?)
      ].compact)
    end
  end

  # Previous and next links between pages in a sequence. Each side takes [title, url] or nil.
  # compact: true shows icon buttons, for a page header.
  def lc_pager(previous: nil, next: nil, label: lc_t("lostcoords.ui.pager.label"), compact: false, **attributes)
    pages = { previous: previous, next: binding.local_variable_get(:next) }
    raise ArgumentError, "lc_pager needs a previous or next page" if pages.values.none?

    tag.nav(**docs_attributes({ aria: { label: label }, class: lc_tw("flex items-stretch gap-related", ("justify-between" unless compact)), data: { slot: "pager" } }, attributes)) do
      safe_join(pages.map do |direction, page|
        next tag.span(class: "flex-1", aria: { hidden: true }) if page.nil? && !compact
        next if page.nil?

        title, url = page
        word = lc_t("lostcoords.ui.pager.#{direction}")
        icon = direction == :previous ? "arrow-left" : "arrow-right"
        glyph = lc_icon(icon, variant: :mini, **{ class: "size-4 shrink-0 rtl:rotate-180", "aria-hidden": true })
        if compact
          link_to(glyph, url, class: "lc-icon-button lc-icon-button--sm", aria: { label: "#{word}: #{title}" }, rel: (direction == :previous ? "prev" : "next"), data: { slot: "pager-#{direction}" })
        else
          link_to(url, rel: (direction == :previous ? "prev" : "next"), data: { slot: "pager-#{direction}" },
            class: lc_tw("flex min-w-0 flex-1 basis-0 flex-col gap-tight rounded-2xl lc-squircle bg-card p-content no-underline text-inherit transition-colors hover:bg-accent sm:max-w-80", ("ms-auto items-end text-end" if direction == :next))) do
            safe_join([
              tag.span(safe_join(direction == :previous ? [ glyph, word ] : [ word, glyph ]), class: "inline-flex items-center gap-tight text-caption text-muted-foreground"),
              tag.span(title, class: "max-w-full truncate text-label")
            ], " ")
          end
        end
      end.compact)
    end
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
