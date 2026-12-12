module Lostcoords::Ui
  module Table
    extend Component
  end

  module TableHelper
    # A table in a region that scrolls sideways when the table is wider than its container, so a wide
    # table never scrolls the page. The region is focusable, so the keyboard can scroll it. class:
    # and the other attributes land on the outer element (the selection's wrapper, the region, or the
    # bare table); table_attributes: reach the <table>.
    #
    # The block gets a builder (Parts::Table): table.sort renders a header that links to the page
    # sorted by its column, which the server does. table.select_all and table.select put a checkbox in
    # the header and in each row, and table.actions fills the bar that shows while rows are selected.
    # A selectable table sits in a wrapper with the lc-table controller, one per table, never per row.
    def lc_table(**options, &block)
      Table.parse(options) => [ { label:, scroll:, variant:, padding:, table_attributes:, sort_param:, direction_param:, page_param:, select_name: }, attributes ]
      attributes = lc_attributes({}, attributes)
      table_attributes = lc_attributes({ class: lc_class("lc-table", (:"padding-#{padding}" unless padding == :md)), data: { slot: "table" } }, table_attributes)
      labelledby = attributes[:aria]&.delete(:labelledby) if scroll
      raise ArgumentError, "a scrolling table needs label: or aria: { labelledby: }" if scroll && label.blank? && labelledby.blank?
      raise ArgumentError, "variant: :framed frames the scrolling region; scroll: false has none" if !scroll && variant == :framed

      id = (attributes[:id] || table_attributes[:id] || label&.parameterize.presence || labelledby).to_s
      builder = Parts::Table.new(self, id, sort: [ sort_param.to_s, direction_param.to_s, page_param&.to_s ], select_name: select_name)
      content = capture(builder, &block) if block
      raise ArgumentError, "a table with row selection needs label: or id:, which its bar's ids start from" if builder.selectable && id.blank?

      table_attributes = lc_attributes(table_attributes, { aria: { label: label } }) unless scroll
      outer = builder.selectable ? {} : attributes
      table = scroll ? tag.table(content, **table_attributes) : tag.table(content, **lc_attributes(table_attributes, outer))
      if scroll
        region = { class: lc_class("lc-table-scroll", (:framed if variant == :framed)), role: "region", tabindex: 0, aria: { label: label, labelledby: labelledby }, data: { slot: "table-scroll" } }
        table = tag.div(table, **lc_attributes(region, outer))
      end
      builder.selectable ? lc_table_selection(table, builder, attributes) : table
    end

    private
      # The table with the bar its selection shows and the polite status that reads the count out.
      # The count is the server's until the controller connects, so a page rendered with rows
      # selected opens with its bar.
      def lc_table_selection(table, builder, attributes)
        one, other = %w[one other].map { |form| lc_t("lostcoords.ui.table.selected.#{form}", count: "%{count}") }
        count = builder.checked
        bar = tag.div(hidden: count.zero?, role: "group", class: "lc-table-bar #{lc_glass_classes(:bar)}", aria: { labelledby: "#{builder.id}-count" },
          data: { slot: "table-bar" }) do
          safe_join([
            tag.span(lc_t("lostcoords.ui.table.selected", count: count), id: "#{builder.id}-count", data: { slot: "table-count" }),
            lc_table_matching(builder),
            builder.rendered_actions,
            lc_icon_button(lc_t("lostcoords.ui.table.clear"), icon: "x-mark", size: :sm, data: { slot: "table-clear" })
          ].compact)
        end
        status = tag.span(class: "lc-sr-only", role: "status", data: { slot: "table-status" })
        all = (lc_t("lostcoords.ui.table.all_selected", count: number_with_delimiter(builder.matching)) if builder.matching)
        tag.div(safe_join([ table, bar, status ]), **lc_attributes({ data: { slot: "table-selection" } }, attributes, { data: {
          controller: "lc-table", lc_table_one: one, lc_table_other: other, lc_table_all: all, lc_table_matching: builder.matching
        } }))
      end

      # "Select all 1,234": a toggle the bar shows once every row on the page is selected and more
      # rows match, with the hidden field it turns on. The field belongs to the actions form, or the
      # form around the table.
      def lc_table_matching(builder)
        return unless builder.matching

        toggle = lc_button(lc_t("lostcoords.ui.table.matching", count: number_with_delimiter(builder.matching)), variant: :ghost, size: :sm, hidden: true,
          aria: { pressed: false }, data: { slot: "table-matching" })
        field = hidden_field_tag(builder.matching_name, true, id: nil, disabled: true, form: builder.actions_form, data: { slot: "table-matching-field" })
        toggle + field
      end
  end
end
