require_relative "typography_helper"

module Lostcoords::Ui
  # Space between things belongs to the layout helpers; components never set outer margin.
  module Stack
    extend Component
    component classes: %w[lc-stack lc-stack--group lc-stack--heading lc-stack--inset lc-stack--region lc-stack--related lc-stack--section lc-stack--tight]
    element :div, option: :as
    GAPS = %i[tight related heading content group inset section region].freeze
    option :gap, "The space between its children", GAPS, default: :content
    option :as, "The element, such as :section, :ul or :form, for layout that carries meaning", default: :div
  end

  module Inline
    extend Component
    component classes: %w[lc-inline lc-inline--content lc-inline--group lc-inline--heading lc-inline--inset lc-inline--region lc-inline--section lc-inline--tight]
    element :div, option: :as
    option :gap, "The space between its children", Stack::GAPS, default: :related
    option :as, "The element", default: :div
  end

  module Split
    extend Component
    component classes: %w[lc-split lc-split--aside-lg lc-split--aside-sm]
    element :div, option: :as
    option :aside, "The aside's width from lg: 16rem, 20rem or 24rem", %i[sm md lg], default: :md
    option :as, "The element", default: :div
  end

  module Columns
    extend Component
    component classes: %w[lc-columns lc-columns--3]
    element :div, option: :as
    option :count, "2 from lg, or 3 from xl (2 from md)", [ 2, 3 ]
    option :as, "The element", default: :div
  end

  module Container
    extend Component
    component classes: %w[lc-container lc-container--form lc-container--reading]
    element :div, option: :as
    option :size, "page pads its sides with the gutter or the safe-area inset, whichever is wider; reading and form are narrower measures", %i[page reading form]
    option :as, "The element", default: :div
  end

  module Section
    extend Component
    component classes: %w[lc-section lc-section--header-from-sm]
    element :section
    option :title, "The heading", required: true
    option :level, "The heading's level", Heading.values(:level)
    option :actions, "Content, or a callable, for the end of the heading row"
    flag :anchor, "Links the heading to the section's id:, for pages readers link into"
    option :header_from, "The breakpoint from which the heading row shows, for content that explains itself on a phone; below it the heading stays for screen readers. nil shows it at every width", [ :sm ], default: nil
    removed :header, "use header_from: :sm for header: :from_sm, or leave it out for :visible", "0.24.0"
  end

  module SectionHeader
    extend Component
    component classes: %w[lc-section-header]
    element :header, option: :as
    option :as, "The element", default: :header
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
