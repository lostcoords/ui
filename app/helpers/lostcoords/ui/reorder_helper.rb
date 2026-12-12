require_relative "list_group_helper"

module Lostcoords::Ui
  module Reorder
    extend Component
    component classes: %w[lc-reorder lc-reorder--horizontal lc-reorder--plain],
      slots: %w[reorder reorder-chip reorder-form reorder-handle reorder-instructions reorder-item reorder-list reorder-status reorder-value],
      attributes: %w[data-lc-reorder-title], controllers: %w[lc-reorder]
    event "lc-reorder:change", "An item was moved; the order field holds it already", detail: { item: "The element moved", from: "Its old index", to: "Its new index", order: "Every item's value, in order" }
    element :div, only: :lc_reorder
    element :li, only: :item
    option :id, "The id the instructions' id starts from", required: true
    option :label, "Names the list", required: true
    option :name, "Each item's hidden field, such as \"member_ids[]\": the form around the list sends the values in their new order"
    flag :submit, "Submits the form around the list after each move, through Turbo, so the new order saves as it is made"
    option :url, "Sends the order here after each move, from a form of the list's own, so the list needs no form around it and its rows can hold forms of their own; needs name:"
    option :method, "The HTTP method url: sends the order with", %i[patch post put], default: :patch
    option :form_attributes, "With url:, attributes for the form the order is sent from, such as data: { turbo_frame: \"_top\" }", only: :lc_reorder, default: {}
    option :variant, "plain draws no list group and wraps no row in a padded list row: the list is the items you give it, and class: on an item styles its row", %i[grouped plain], only: :lc_reorder
    option :drag, "handle: only a row's handle drags it. row: the whole row drags, the handle staying for the keyboard and screen readers: a mouse or pen drags after moving a few pixels, a finger after a long press (the page still scrolls under it), and a link, button or field in the row works as itself", %i[handle row], default: :handle
    option :orientation, "Rows down the page, or items along a line that wraps, such as chips (the left and right arrows move them)", %i[vertical horizontal]
    argument :title, "The item's main line, which names its handle and the announcements", only: :item
    argument :block, "Content that trails the title, before the handle; or, with list.handle inside it, the whole row, the handle where it puts it", only: :item
    option :value, "The item's hidden field's value, such as its record's id", only: :item, required: true
    option :draggable, "false makes an item that can't be dragged or picked up for now: it stays in the list and its field is sent, and the others can move past it. It renders data-fixed and its handle hidden; your script removes data-fixed to let it move (a language switched on) and sets it to stop it again", [ true, false ], only: :item, default: true
    option :subtitle, "As on lc_list_row", only: :item
    option :icon, "As on lc_list_row", only: :item
    key %w[ArrowUp ArrowDown], "Moves to the previous or next handle; with a row picked up, moves the row up or down"
    key %w[ArrowLeft ArrowRight], "With orientation: :horizontal, the same along the line, flipped in right-to-left text"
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
    # sends it after each move, as a Turbo form submit (method: :patch on the form). url: sends it
    # from a form of the list's own instead, so the rows can hold forms. A move dispatches
    # lc-reorder:change with { item, from, to, order }.
    #
    #   <%= form_with url: member_order_path, method: :patch do %>
    #     <%= lc_reorder id: "members", label: "Members", name: "member_ids[]", submit: true do |list| %>
    #       <% @members.each do |member| %>
    #         <%= list.item member.name, value: member.id, subtitle: member.email %>
    #       <% end %>
    #     <% end %>
    #   <% end %>
    #
    # An item whose block calls list.handle is a row of the caller's own, with the handle where the
    # block puts it. draggable: false is an item that has no handle. variant: :plain draws no list
    # group and no padded list row around the rows; form_attributes: reach the form url: sends from.
    # drag: :row lets a person drag a row from anywhere in it (a long press on touch), the handle
    # staying for the keyboard. orientation: :horizontal lays the items along a line (chips), and a list can sit
    # inside another's row: each list moves only its own items.
    def lc_reorder(**options, &block)
      Reorder.parse(options) => [ { id:, label:, name:, submit:, url:, method:, form_attributes:, variant:, orientation:, drag: }, attributes ]
      lc_label!(id, :id)
      lc_label!(label, :label)
      raise ArgumentError, "url: sends the rows' hidden fields; give name:" if url && name.blank?

      instructions = "#{id}-instructions"
      form = ("#{id}-form" if url)
      list = Parts::Reorder.new(self, instructions)
      capture(list, &block) if block

      horizontal = orientation == :horizontal
      messages = %i[picked moved dropped cancelled].to_h do |key|
        [ :"lc_reorder_#{key}_value", lc_t("lostcoords.ui.reorder.#{key}", item: "%{item}", position: "%{position}", count: "%{count}") ]
      end
      plain = variant == :plain
      items = list.items.map do |item|
        value = (hidden_field_tag(name, item.value, id: nil, form: form, data: { slot: "reorder-value" }) if name)
        tag.li(lc_reorder_row(list, item, horizontal, plain, value), **lc_attributes({ data: { slot: "reorder-item", lc_reorder_target: "item", lc_reorder_title: item.title, fixed: (true unless item.draggable) } }, item.attributes))
      end
      root = { id: id, class: lc_class("lc-reorder", (:horizontal if horizontal), (:plain if plain)),
        data: { slot: "reorder", controller: "lc-reorder", lc_reorder_submit_value: (true if submit || url), lc_reorder_orientation_value: (orientation if horizontal), lc_reorder_drag_value: (drag if drag == :row), **messages } }
      tag.div(**lc_attributes(root, attributes)) do
        safe_join([
          tag.ul(safe_join(items), class: ("lc-list-group" unless horizontal || plain), role: "list", aria: { label: label },
            data: { slot: "reorder-list", lc_reorder_target: "list", action: "pointerdown->lc-reorder#grab keydown->lc-reorder#key focusout->lc-reorder#leave" }),
          tag.p(lc_t("lostcoords.ui.reorder.instructions"), id: instructions, hidden: true, data: { slot: "reorder-instructions" }),
          tag.span(class: "lc-sr-only", role: "status", aria: { atomic: true }, data: { slot: "reorder-status", lc_reorder_target: "status" }),
          (lc_reorder_form(url, method, form, form_attributes) if url)
        ].compact)
      end
    end

    private
      def lc_reorder_form(url, method, id, attributes)
        form = lc_attributes({ id: id, hidden: true, data: { slot: "reorder-form" } }, attributes)
        form_with(url: url, method: method, data: form[:data], html: form.except(:data)) { "" }
      end

      # The row inside an item: the caller's own (its block placed the handle), a chip along a line,
      # or a list row with the handle at its end. The hidden field goes last.
      def lc_reorder_row(list, item, horizontal, plain, value)
        if item.row
          content = horizontal || plain ? item.content : tag.div(item.content, class: "lc-list-row", data: { slot: "list-row" })
          return safe_join([ content, value ].compact)
        end

        handle = list.handle_for(item.title)
        if horizontal
          chip = tag.div(safe_join([ handle, tag.span(item.title, data: { slot: "list-item-title" }), item.content ].compact), data: { slot: "reorder-chip" })
          return safe_join([ chip, value ].compact)
        end

        row = lc_list_item(item.title, subtitle: item.subtitle, icon: item.icon) { safe_join([ item.content, handle ].compact) }
        return safe_join([ row, value ].compact) if plain

        tag.div(class: "lc-list-row lc-list-row--padding-none", data: { slot: "list-row" }) { safe_join([ row, value ].compact) }
      end
  end
end
