module Lostcoords::Ui
  module Rating
    extend Component
    component classes: %w[lc-rating lc-rating--display lc-rating-input], slots: %w[rating rating-clear rating-items rating-star], variables: %w[--lc-rating-color]
    element :span, :fieldset, via: :lc_fieldset
    option :value, "With name:, the whole number of stars checked to start with; without it, the rating shown, such as 4.5"
    option :name, "The radios' name, which makes it an input; without one it only shows value:"
    option :label, "Names the stars: the legend of an input, which needs one; a shown rating reads \"4.5 out of 5\" unless it is given"
    option :max, "How many stars", [ Integer ], default: 5
    flag :clearable, "An input starts with a choice of no stars, which submits \"\", so a rating can be taken back"
  end

  module RatingHelper
    # Stars. With name: it is an input: a fieldset of native radios, one per star, so arrow keys move
    # between them, it submits and resets with its form and works without JavaScript; the rest of
    # the options are lc_fieldset's (hint:, error:, id:, disabled:). Without name: it shows value:,
    # filled to the fraction, and reads "4.5 out of 5".
    def lc_rating(**options)
      Rating.parse(options) => [ { value:, name:, label:, max:, clearable: }, attributes ]
      raise ArgumentError, "Invalid max: #{max}. A rating has at least one star" unless max.positive?

      name ? lc_rating_input(name, value, label, max, clearable, attributes) : lc_rating_display(value, label, max, attributes)
    end

    private
      def lc_rating_input(name, value, label, max, clearable, attributes)
        lc_label!(label, :label)
        checked = Integer(value.to_s, exception: false) if value.present?
        raise ArgumentError, "Invalid value: #{value.inspect}. An input's rating is a whole number from 1 to #{max}" if value.present? && !checked&.between?(1, max)

        radio = ->(item_value, aria_label, on) { tag.input(type: "radio", name: name, value: item_value, checked: on, class: "lc-rating-input", aria: { label: aria_label }) }
        clear = tag.label(radio.call("", lc_t("lostcoords.ui.rating.clear"), checked.nil?) + lc_icon("x-mark", variant: :mini), data: { slot: "rating-clear" }) if clearable
        stars = (1..max).map do |count|
          tag.label(radio.call(count, lc_t("lostcoords.ui.rating.star", count: count), checked == count), data: { slot: "rating-star" })
        end
        lc_fieldset(legend: label, **lc_attributes({ class: "lc-rating", data: { slot: "rating" } }, attributes)) do
          tag.span(safe_join([ clear, *stars ].compact), data: { slot: "rating-items" })
        end
      end

      # The stars are one mask tiled max times, each tile a star with a gap; the fill stops at the
      # value's place along them, in the middle of the star it splits.
      def lc_rating_display(value, label, max, attributes)
        rating = Float(value.to_s, exception: false)
        raise ArgumentError, "Invalid value: #{value.inspect}. A shown rating is a number from 0 to #{max}" unless rating&.between?(0, max)

        whole, part = rating.divmod(1)
        fill = (whole * 1.25 + (part.positive? ? 0.125 + part : 0)) / (max * 1.25) * 100
        shown = number_with_precision(rating, precision: 1, strip_insignificant_zeros: true)
        defaults = { class: "lc-rating lc-rating--display", role: "img", aria: { label: label.presence || lc_t("lostcoords.ui.rating.value", value: shown, max: max) },
          style: "--_lc-rating-max: #{max}; --_lc-rating-fill: #{fill.round(2)}%", data: { slot: "rating" } }
        tag.span(**lc_attributes(defaults, attributes))
      end
  end
end
