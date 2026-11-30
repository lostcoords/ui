module Lostcoords::Ui
  module FormHelper
    # form_with with Lostcoords::Ui::FormBuilder, so form.text_field, form.field and form.submit
    # render the kit's controls. card: true makes the form the card (padding: is lc_card's), and
    # gap: makes it a stack, so the form needs no wrapper element.
    def lc_form_with(card: false, padding: :md, gap: nil, **options, &block)
      padding = lc_option!(:padding, padding, Card::PADDINGS)
      gap = lc_option!(:gap, gap || :inset, Layout::GAPS) if card || gap
      classes = [
        "lc-form",
        (lc_class("lc-card", (:"padding-#{padding}" unless padding == :md)) if card),
        (lc_class("lc-stack", (gap unless gap == :content)) if gap)
      ]
      form_with(**lc_attributes({ class: classes, data: { slot: ("card" if card) } }, options), builder: Lostcoords::Ui::FormBuilder, &block)
    end
  end
end
