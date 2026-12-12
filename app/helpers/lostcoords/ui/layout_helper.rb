require_relative "typography_helper"

module Lostcoords::Ui
  # Space between things belongs to the layout helpers; components never set outer margin.
  module Stack
    extend Component
    GAPS = %i[tight related heading content group inset section region].freeze
  end

  module Inline
    extend Component
  end

  module Split
    extend Component
  end

  module Columns
    extend Component
  end

  module Container
    extend Component
  end

  module Section
    extend Component
  end

  module SectionHeader
    extend Component
  end

  module LayoutHelper
    # A column of children.
    def lc_stack(**options, &block)
      Stack.parse(options) => [ { gap:, as: }, attributes ]
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: lc_class("lc-stack", (gap unless gap == :content)) }, attributes))
    end

    # A row of children that wraps, centred on the cross axis.
    def lc_inline(**options, &block)
      Inline.parse(options) => [ { gap:, as: }, attributes ]
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: lc_class("lc-inline", (gap unless gap == :related)) }, attributes))
    end

    # A main column and an aside: one column on small screens, and from lg a flexible main beside an
    # aside of fixed width. Children align to the top.
    def lc_split(**options, &block)
      Split.parse(options) => [ { aside:, as: }, attributes ]
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: lc_class("lc-split", (:"aside-#{aside}" unless aside == :md)) }, attributes))
    end

    # Groups that flow into balanced columns, as newspaper columns do, without breaking a group across
    # two. Children keep a section's spacing.
    def lc_columns(**options, &block)
      Columns.parse(options) => [ { count:, as: }, attributes ]
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: lc_class("lc-columns", (count unless count == 2)) }, attributes))
    end

    # The page's width, centred.
    def lc_container(**options, &block)
      Container.parse(options) => [ { size:, as: }, attributes ]
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: lc_class("lc-container", (size unless size == :page)) }, attributes))
    end

    # A titled section: the heading row, then the block in a stack.
    def lc_section(**options, &block)
      Section.parse(options) => [ { title:, level:, actions:, anchor:, header_from: }, attributes ]
      lc_label!(title, :title)
      raise ArgumentError, "anchor: true needs an id" if anchor && attributes[:id].blank?

      classes = [ lc_class("lc-section", (:"header-from-#{header_from}" if header_from)), ("lc-anchor-target" if anchor) ]
      tag.section(**lc_attributes({ class: classes }, attributes)) do
        heading = lc_heading(title, level: level, size: :heading, anchor: (attributes[:id] if anchor))
        action_content = actions.respond_to?(:call) ? capture(&actions) : actions
        safe_join([ lc_section_header { safe_join([ heading, action_content ].compact) }, lc_stack(&block) ])
      end
    end

    # A heading row: its children sit at either end, and it keeps a control's height, so a row with
    # actions and one without line up. Use it for a section or card whose heading needs more than a
    # title, such as a lede under it or a button beside it.
    def lc_section_header(**options, &block)
      SectionHeader.parse(options) => [ { as: }, attributes ]
      content_tag(as, (capture(&block) if block), **lc_attributes({ class: "lc-section-header" }, attributes))
    end
  end
end
