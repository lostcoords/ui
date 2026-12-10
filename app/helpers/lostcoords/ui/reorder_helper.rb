require_relative "list_group_helper"

module Lostcoords::Ui
  module Reorder
    extend Component
    component classes: %w[lc-reorder], slots: %w[reorder reorder-handle reorder-instructions reorder-item reorder-list reorder-status],
      controllers: %w[lc-reorder], events: %w[lc-reorder:change]
    option :id, "The id the instructions' id starts from", required: true
    option :label, "Names the list", required: true
    option :name, "Each item's hidden field, such as \"member_ids[]\": the form around the list sends the values in their new order"
    flag :submit, "Submits the form around the list after each move, through Turbo, so the new order saves as it is made"
    argument :title, "The item's main line, which names its handle and the announcements", only: :item
    argument :block, "Content that trails the title, before the handle", only: :item
    option :value, "The item's hidden field's value, such as its record's id", only: :item, required: true
    option :subtitle, "As on lc_list_row", only: :item
    option :icon, "As on lc_list_row", only: :item
    key %w[ArrowUp ArrowDown], "Moves to the previous or next handle; with a row picked up, moves the row up or down"
    key %w[Space Enter], "On a handle, picks its row up; with a row picked up, drops it where it is"
    key %w[Home End], "With a row picked up, moves it to the top or the bottom"
    key "Escape", "Puts a picked-up row back where it was"
    aria "role=list", "The list, named by label:"
    aria "aria-describedby", "On each handle, the instructions, read as it takes focus; the handles are one Tab stop"
    aria "role=status", "Reads out each pick-up, move and drop"
  end

  module ReorderHelper
    # A list a person puts in order: each row has a handle that a mouse or a finger drags (the list
    # scrolls near the screen's edges), and that the keyboard picks up with Space, moves with the
    # arrow keys (Home and End to the ends), drops with Space and puts back with Escape; each step is
    # announced. The order is the rows' hidden fields (name:) in the form around the list; submit:
    # sends it after each move, as a Turbo form submit (method: :patch on the form). A move dispatches
    # lc-reorder:change with { item, from, to, order }.
    #
    #   <%= form_with url: member_order_path, method: :patch do %>
    #     <%= lc_reorder id: "members", label: "Members", name: "member_ids[]", submit: true do |list| %>
    #       <% @members.each do |member| %>
    #         <%= list.item member.name, value: member.id, subtitle: member.email %>
    #       <% end %>
    #     <% end %>
    #   <% end %>
    def lc_reorder(**options, &block)
      Reorder.parse(options) => [ { id:, label:, name:, submit: }, attributes ]
      lc_label!(id, :id)
      lc_label!(label, :label)
      list = Parts::Reorder.new(self)
      capture(list, &block) if block

      instructions = "#{id}-instructions"
      messages = %i[picked moved dropped cancelled].to_h do |key|
        [ :"lc_reorder_#{key}_value", lc_t("lostcoords.ui.reorder.#{key}", item: "%{item}", position: "%{position}", count: "%{count}") ]
      end
      items = list.items.each_with_index.map do |item, index|
        handle = lc_icon_button(lc_t("lostcoords.ui.reorder.handle", item: item.title), icon: "bars-2", size: :sm, tabindex: (index.zero? ? 0 : -1),
          aria: { describedby: instructions }, data: { slot: "reorder-handle", lc_reorder_target: "handle" })
        row = tag.div(class: "lc-list-row lc-list-row--padding-none", data: { slot: "list-row" }) do
          safe_join([
            lc_list_item(item.title, subtitle: item.subtitle, icon: item.icon) { safe_join([ item.content, handle ].compact) },
            (hidden_field_tag(name, item.value, id: nil) if name)
          ].compact)
        end
        tag.li(row, **lc_attributes({ data: { slot: "reorder-item", lc_reorder_target: "item" } }, item.attributes))
      end
      root = { id: id, class: "lc-reorder", data: { slot: "reorder", controller: "lc-reorder", lc_reorder_submit_value: (true if submit), **messages } }
      tag.div(**lc_attributes(root, attributes)) do
        safe_join([
          tag.ul(safe_join(items), class: "lc-list-group", role: "list", aria: { label: label },
            data: { slot: "reorder-list", lc_reorder_target: "list", action: "pointerdown->lc-reorder#grab keydown->lc-reorder#key focusout->lc-reorder#leave" }),
          tag.p(lc_t("lostcoords.ui.reorder.instructions"), id: instructions, hidden: true, data: { slot: "reorder-instructions" }),
          tag.span(class: "lc-sr-only", role: "status", aria: { atomic: true }, data: { slot: "reorder-status", lc_reorder_target: "status" })
        ])
      end
    end
  end
end
