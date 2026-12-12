module Lostcoords::Ui
  module Table
    extend Component
    component classes: %w[lc-table lc-table--padding-lg lc-table--padding-none lc-table--padding-sm lc-table-bar lc-table-scroll lc-table-scroll--framed],
      slots: %w[table table-actions table-bar table-count table-matching table-scroll table-select table-selection table-sort table-status],
      variables: %w[--lc-table-rule --lc-table-selected], attributes: %w[data-lc-selected], controllers: %w[lc-table]
    event "lc-table:change", "The selected rows changed", detail: { values: "The selected rows' values", matching: "Whether every row the filter matches is selected" }
    element :div, :table, only: :lc_table
    element :th, only: %i[sort select_all]
    element :td, only: :select
    argument :block, "The table's rows; it yields a builder for sort links, row selection and the actions bar"
    option :label, "Names the scrolling region; or pass aria: { labelledby: } for a heading on the page"
    option :scroll, "false renders the bare table, for one that always fits", [ true, false ]
    option :variant, "framed rounds the region that scrolls and draws a hairline around it, for a table on its own on the page", %i[default framed]
    option :padding, "Its cells' padding: sm a step less, for a dense table, lg a step more; none keeps the cells' and drops the first and last columns' outer padding, so its text lines up with the text around it, as in a padded card", %i[md sm lg none]
    option :table_attributes, "Attributes for the <table>; class: and the rest land on the outer element: the selection's wrapper, else the region that scrolls, else the table", default: {}
    option :sort_param, "The query parameter a sort link sets to its column's key", default: "sort"
    option :direction_param, "The query parameter a sort link sets to asc or desc", default: "direction"
    option :page_param, "The query parameter a sort link drops, so the new order starts on its first page; nil keeps it", default: "page", allow_nil: true
    option :select_name, "The name each row's checkbox submits its value under", default: "ids[]"
    argument :label, "The column's heading", only: :sort
    argument :key, "What the sort parameter says for this column", only: :sort
    option :default, "Marks the column the page is sorted by when the request names no sort, in this direction", %i[asc desc], default: nil, only: :sort
    option :first, "The order a press on the column asks for while it isn't the sort: desc for dates and amounts, newest or largest first", %i[asc desc], default: :asc, only: :sort
    option :direction, "Sorts the column one way only: every press asks for this order, never the reverse", %i[asc desc], default: nil, only: :sort
    option :matching, "How many rows match across every page: once every row shown is selected, the bar offers to select them all", [ Integer ], default: nil, only: :select_all
    option :matching_name, "The hidden field the actions form sends, with the value true, while every matching row is selected", default: "all_matching", only: :select_all
    argument :value, "What the row's checkbox submits, such as the record's id", only: :select
    option :label, "Names the row's checkbox: \"Select <label>\"", required: true, only: :select
    flag :checked, "Starts selected", only: :select
    argument :url, "Where the actions bar's form submits; a button's formaction: sends one elsewhere", only: :actions
    argument :block, "The submit buttons, each sending the selected rows' values", only: :actions
    argument :attributes, "form_with's options, such as method:", only: :actions
    pattern "table"
    key "Space", "On a row's checkbox, selects or clears the row"
    key "Shift+Space", "On a row's checkbox, gives every row from the last one chosen to this one its state, as a Shift-click does"
    key "Escape", "Clears the selection"
    aria "role=region", "The wrapper that scrolls a wide table, named by label: and in the Tab order, so the keyboard can scroll it"
    aria "aria-sort", "On the header of the column the table is sorted by: ascending or descending"
    aria "role=group", "The selection bar, named by its count"
    aria "role=status", "Reads out how many rows are selected"
    removed :scroll_attributes, "pass them to lc_table, whose attributes land on the region that scrolls, or table_attributes: for the <table>", "0.24.0"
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
          data: { slot: "table-bar", lc_table_target: "bar" }) do
          safe_join([
            tag.span(lc_t("lostcoords.ui.table.selected", count: count), id: "#{builder.id}-count", data: { slot: "table-count", lc_table_target: "count" }),
            lc_table_matching(builder),
            builder.rendered_actions,
            lc_icon_button(lc_t("lostcoords.ui.table.clear"), icon: "x-mark", size: :sm, data: { action: "lc-table#clear" })
          ].compact)
        end
        status = tag.span(class: "lc-sr-only", role: "status", data: { slot: "table-status", lc_table_target: "status" })
        all = (lc_t("lostcoords.ui.table.all_selected", count: number_with_delimiter(builder.matching)) if builder.matching)
        tag.div(safe_join([ table, bar, status ]), **lc_attributes({ data: { slot: "table-selection" } }, attributes, { data: {
          controller: "lc-table", lc_table_one_value: one, lc_table_other_value: other, lc_table_all_value: all,
          lc_table_matching_value: builder.matching, action: "change->lc-table#change click->lc-table#pick keydown->lc-table#key"
        } }))
      end

      # "Select all 1,234": a toggle the bar shows once every row on the page is selected and more
      # rows match, with the hidden field it turns on. The field belongs to the actions form, or the
      # form around the table.
      def lc_table_matching(builder)
        return unless builder.matching

        toggle = lc_button(lc_t("lostcoords.ui.table.matching", count: number_with_delimiter(builder.matching)), variant: :ghost, size: :sm, hidden: true,
          aria: { pressed: false }, data: { slot: "table-matching", lc_table_target: "matching", action: "lc-table#matchAll" })
        field = hidden_field_tag(builder.matching_name, true, id: nil, disabled: true, form: builder.actions_form, data: { lc_table_target: "matchingField" })
        toggle + field
      end
  end
end
