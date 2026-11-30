module Lostcoords::Ui
  module Layout
    # Space between things belongs to these helpers; components never set outer margin.
    GAPS = %i[tight related heading content inset section].freeze
    CONTAINER_SIZES = %i[page reading form].freeze
    # The aside's width from the lg breakpoint: 16rem, 20rem or 24rem.
    SPLIT_ASIDES = %i[sm md lg].freeze
    COLUMN_COUNTS = [ 2, 3 ].freeze
  end

  module LayoutHelper
    # A column of children. as: picks the element, such as :section, :ul or :form, for layout that
    # carries meaning.
    def lc_stack(gap: :content, as: :div, **attributes, &block)
      gap = lc_option!(:gap, gap, Layout::GAPS)
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: lc_class("lc-stack", (gap unless gap == :content)) }, attributes))
    end

    # A row of children that wraps, centred on the cross axis.
    def lc_inline(gap: :related, as: :div, **attributes, &block)
      gap = lc_option!(:gap, gap, Layout::GAPS)
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: lc_class("lc-inline", (gap unless gap == :related)) }, attributes))
    end

    # A main column and an aside: one column on small screens, and from lg a flexible main beside an
    # aside of fixed width. Children align to the top.
    def lc_split(aside: :md, as: :div, **attributes, &block)
      aside = lc_option!(:aside, aside, Layout::SPLIT_ASIDES)
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: lc_class("lc-split", (:"aside-#{aside}" unless aside == :md)) }, attributes))
    end

    # Groups that flow into balanced columns, as newspaper columns do, without breaking a group across
    # two: count: 2 from lg, or 3 from xl (2 from md). Children keep a section's spacing.
    def lc_columns(count: 2, as: :div, **attributes, &block)
      count = lc_option!(:count, count, Layout::COLUMN_COUNTS)
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: lc_class("lc-columns", (count unless count == 2)) }, attributes))
    end

    # The page's width, centred. :page pads its sides with the gutter, or the safe-area inset where
    # that is wider; :reading and :form are narrower measures.
    def lc_container(size: :page, as: :div, **attributes, &block)
      size = lc_option!(:size, size, Layout::CONTAINER_SIZES)
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: lc_class("lc-container", (size unless size == :page)) }, attributes))
    end

    # A titled section: the heading row, then the block in a stack. actions: is content or a callable
    # for the end of the heading row. anchor: true links the heading to the section's id:, for pages
    # readers link into. header: :from_sm shows the heading row from sm up, for content that explains
    # itself on a phone; below sm the heading stays for screen readers and the actions go.
    def lc_section(title:, level: 2, actions: nil, anchor: false, header: :visible, **attributes, &block)
      lc_label!(title, :title)
      raise ArgumentError, "anchor: true needs an id" if anchor && attributes[:id].blank?

      header = lc_option!(:header, header, %i[visible from_sm])
      classes = [ lc_class("lc-section", (:"header-from-sm" if header == :from_sm)), ("lc-anchor-target" if anchor) ]
      tag.section(**lc_attributes({ class: classes }, attributes)) do
        heading = lc_heading(title, level: level, size: :heading, anchor: (attributes[:id] if anchor))
        action_content = actions.respond_to?(:call) ? capture(&actions) : actions
        safe_join([ lc_section_header { safe_join([ heading, action_content ].compact) }, lc_stack(&block) ])
      end
    end

    # A heading row: its children sit at either end, and it keeps a control's height, so a row with
    # actions and one without line up. Use it for a section or card whose heading needs more than a
    # title, such as a lede under it or a button beside it.
    def lc_section_header(as: :header, **attributes, &block)
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: "lc-section-header" }, attributes))
    end
  end
end
