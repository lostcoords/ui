require_relative "card_helper"
require_relative "layout_helper"

module Lostcoords::Ui
  module Form
    extend Component
    component helpers: %i[lc_form_with], classes: %w[lc-form]
    argument :attributes, "form_with's own options, such as model: and url:"
    flag :card, "Makes the form the card, so it needs no wrapper element"
    option :padding, "The card's padding, as on lc_card", Card.values(:padding)
    option :gap, "Makes the form a stack with this gap, as on lc_stack; inset on a card by default", Stack::GAPS, default: nil
    option :html, "The form's attributes, as form_with takes them", default: {}
  end

  module FormHelper
    # form_with with Lostcoords::Ui::FormBuilder, so form.text_field, form.field and form.submit
    # render the kit's controls. Everything else is form_with's.
    FORM_ATTRIBUTES = %i[class data aria id style].freeze

    def lc_form_with(**options, &block)
      Form.parse(options) => [ { card:, padding:, gap:, html: }, options ]
      gap ||= :inset if card
      classes = [
        "lc-form",
        (lc_class("lc-card", (:"padding-#{padding}" unless padding == :md)) if card),
        (lc_class("lc-stack", (gap unless gap == :content)) if gap)
      ]
      # form_with's own options (model:, url:, scope:) pass through; the form's attributes, given
      # as html: or at the top level as form_with takes them, add to the kit's.
      attributes = lc_attributes(lc_attributes({ class: classes, data: { slot: ("card" if card) } }, html), options.slice(*FORM_ATTRIBUTES))
      form_with(**options.except(*FORM_ATTRIBUTES), html: attributes, builder: Lostcoords::Ui::FormBuilder, &block)
    end
  end
end
