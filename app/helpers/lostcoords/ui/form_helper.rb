module Lostcoords::Ui
  module FormHelper
    # The edge of a form field, shared by lc_input, lc_select and lc_select_trigger(variant: :field): the
    # 3:1 outline, its hover, the invalid edge and halo, and the disabled fill.
    FIELD_EDGE =
      "border border-input enabled:not-aria-invalid:hover:border-[color-mix(in_oklab,var(--input),var(--foreground)_22%)] rounded-xl lc-squircle " \
      "aria-invalid:border-destructive aria-invalid:shadow-[0_0_0_3px_color-mix(in_oklab,var(--destructive)_16%,transparent)] " \
      "lc-disabled:cursor-not-allowed lc-disabled:text-[color-mix(in_oklab,var(--foreground)_38%,transparent)] " \
      "lc-disabled:bg-[color-mix(in_oklab,var(--foreground)_4%,transparent)]"

    INPUT_BASE =
      "w-full max-w-full min-w-0 " \
      "px-3 " \
      "font-sans text-base bg-transparent text-foreground placeholder:text-muted-foreground " \
      "#{FIELD_EDGE} " \
      "transition-[border-color,box-shadow] duration-(--lc-motion-quick) ease-(--lc-ease-out)"

    # variant: :filled is a filled pill with no edge, the lc_search look, for search inside a picker or
    # sheet; its magnifier icon and fill identify it. It takes bg-tile, so it shows on a card too.
    INPUT_VARIANTS = {
      outline: nil,
      filled: "rounded-pill border-transparent bg-tile pe-4 enabled:not-aria-invalid:hover:border-transparent lc-enabled:hover:bg-accent"
    }.freeze

    # Text and nothing else: for a control inside a row that draws the focus ring itself, such as lc_list_field.
    INPUT_PLAIN =
      "w-full max-w-full min-w-0 min-h-9 p-0 border-0 bg-transparent font-sans text-base text-foreground " \
      "placeholder:text-muted-foreground aria-invalid:placeholder:text-destructive outline-none"

    FIELD_BASE = "lc-field grid min-w-0 has-aria-invalid:[&>label]:text-destructive aria-invalid:[&>legend]:text-destructive"
    FIELD_SIZES = { sm: "gap-tight", md: "gap-related" }.freeze
    # Field labels use the text roles; TypographyHelper loads after this file, so its sizes are read at call time.
    FIELD_LABEL_ROLES = { sm: :caption, md: :label }.freeze

    FIELD_LABEL_BASE =
      "block font-sans font-semibold text-muted-foreground " \
      "transition-colors duration-(--lc-motion-quick) ease-(--lc-ease-out)"

    # form_with with Lostcoords::Ui::FormBuilder, so form.text_field, form.field and form.submit
    # render library controls. card: true makes the form the card, and gap: makes it a stack, so the
    # form needs no wrapper element.
    def lc_form_with(card: false, padding: :md, gap: nil, **options, &block)
      if card || gap
        stack = lc_stack_class(gap: gap || :inset)
        layout = { class: card ? lc_card_class(padding: padding, extra: stack) : stack, data: ({ slot: "card" } if card) }.compact
        options = lc_legacy_attributes(layout, options)
      end
      form_with(**options, builder: Lostcoords::Ui::FormBuilder, &block)
    end

    def lc_input_class(size: :md, plain: false, variant: :outline, extra: nil)
      size = lc_option!(:size, size, Button::SIZES)
      variant = lc_option!(:variant, variant, INPUT_VARIANTS.keys)
      raise ArgumentError, "plain: true has no fill or edge; drop variant:" if plain && variant != :outline
      return lc_tw(INPUT_PLAIN, extra) if plain

      lc_tw(INPUT_BASE, TailwindHelper::CONTROL_SIZES.fetch(size), INPUT_VARIANTS.fetch(variant), extra)
    end

    # Outlined and rounded like lc_input, with its chevron at the inline end.
    def lc_select_class(size: :md, extra: nil)
      lc_tw(lc_input_class(size: size), "lc-select pe-10 cursor-pointer", extra)
    end

    def lc_textarea_class(extra: nil)
      lc_tw(INPUT_BASE, "min-h-28 py-2 resize-y", extra)
    end

    def lc_field_class(size: :md, extra: nil)
      lc_tw(FIELD_BASE, FIELD_SIZES.fetch(lc_option!(:size, size, FIELD_SIZES.keys)), extra)
    end

    def lc_field_label_class(size: :md, extra: nil)
      role = FIELD_LABEL_ROLES.fetch(lc_option!(:size, size, FIELD_LABEL_ROLES.keys))
      lc_tw(FIELD_LABEL_BASE, { body: "text-body", small: "text-small", label: "text-label font-semibold", caption: "text-caption" }.fetch(role), extra)
    end
  end
end
