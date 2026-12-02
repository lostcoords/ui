module Lostcoords::Ui
  module Table
    extend Component
    component classes: %w[lc-table lc-table-scroll], slots: %w[table table-scroll], variables: %w[--lc-table-rule]
    option :label, "Names the scrolling region; or pass aria: { labelledby: } for a heading on the page"
    option :scroll, "false renders the bare table, for one that always fits", [ true, false ]
  end

  module TableHelper
    # A table in a region that scrolls sideways when the table is wider than its container, so a wide
    # table never scrolls the page. The region is focusable, so the keyboard can scroll it. class:
    # and the other attributes reach the <table>.
    def lc_table(**options, &block)
      Table.parse(options) => [ { label:, scroll: }, attributes ]
      attributes = lc_attributes({ class: "lc-table", data: { slot: "table" } }, attributes)
      return tag.table(**lc_attributes(attributes, { aria: { label: label } }), &block) unless scroll

      labelledby = attributes[:aria]&.delete(:labelledby)
      raise ArgumentError, "a scrolling table needs label: or aria: { labelledby: }" if label.blank? && labelledby.blank?

      region = { class: "lc-table-scroll", role: "region", tabindex: 0, aria: { label: label, labelledby: labelledby }, data: { slot: "table-scroll" } }
      tag.div(tag.table(**attributes, &block), **region)
    end
  end
end
